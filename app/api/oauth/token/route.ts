import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { constantTimeEqual, generateAccessToken, hashSecret, MCP_SCOPES, verifyPkceS256 } from '@/lib/mcp-oauth';
import { parseJsonObjectBody, parseUniqueFormBody, readLimitedBody, RequestBodyTooLargeError } from '@/lib/request-body';

async function readParams(req: NextRequest) {
  const contentType = req.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  const body = await readLimitedBody(req, 64 * 1024);
  if (contentType === 'application/json') return parseJsonObjectBody(body);
  if (contentType === 'application/x-www-form-urlencoded') return parseUniqueFormBody(body);
  throw new Error('Unsupported content type');
}

export async function POST(req: NextRequest) {
  const rateLimit = await checkRateLimit(req, 'oauth');
  if (!rateLimit.allowed && rateLimit.retryAfter) return createRateLimitResponse(rateLimit.retryAfter);

  try {
    const params = await readParams(req);
    const grantType = params.grant_type;
    const clientId = String(params.client_id || '');
    const clientSecret = params.client_secret ? String(params.client_secret) : null;
    const client = await prisma.mcp_oauth_clients.findUnique({ where: { client_id: clientId } });
    if (!client) return NextResponse.json({ error: 'invalid_client' }, { status: 401 });
    if (client.token_endpoint_auth_method === 'client_secret_post') {
      if (!clientSecret || !client.client_secret_hash || !constantTimeEqual(client.client_secret_hash, hashSecret(clientSecret))) {
        return NextResponse.json({ error: 'invalid_client' }, { status: 401 });
      }
    } else if (clientSecret) {
      return NextResponse.json({ error: 'invalid_client' }, { status: 401 });
    }

    if (grantType === 'authorization_code') {
      if (!client.grant_types.includes('authorization_code')) {
        return NextResponse.json({ error: 'unauthorized_client' }, { status: 400 });
      }
      const code = String(params.code || '');
      const redirectUri = String(params.redirect_uri || '');
      const verifier = String(params.code_verifier || '');
      const record = await prisma.mcp_oauth_codes.findFirst({
        where: { code_hash: hashSecret(code), code_type: 'authorization_code' },
      });
      if (!record || record.expires_at < new Date() || record.client_id !== clientId || record.redirect_uri !== redirectUri) {
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }
      if (!verifier || !verifyPkceS256(verifier, record.code_challenge)) {
        return NextResponse.json({ error: 'invalid_grant', error_description: 'Invalid PKCE verifier' }, { status: 400 });
      }
      if (
        record.scopes.some((scope) => !client.scopes.includes(scope) || !(MCP_SCOPES as readonly string[]).includes(scope))
      ) {
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }
      const user = await prisma.users.findUnique({
        where: { id: record.user_id },
        select: { is_active: true, role: true },
      });
      if (!user?.is_active || (record.scopes.includes('admin:blog') && user.role !== 'admin')) {
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }

      const consumed = await prisma.mcp_oauth_codes.deleteMany({
        where: { id: record.id, code_type: 'authorization_code', expires_at: { gt: new Date() } },
      });
      if (consumed.count !== 1) return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      const accessToken = generateAccessToken(record.user_id, record.scopes, clientId);
      const refreshToken = `hkr_${crypto.randomBytes(32).toString('base64url')}`;
      await prisma.mcp_oauth_grants.create({
        data: {
          id: crypto.randomUUID(),
          client_id: clientId,
          user_id: record.user_id,
          scopes: record.scopes,
          access_token_hash: hashSecret(accessToken),
          refresh_token_hash: hashSecret(refreshToken),
          previous_refresh_token_hash: null,
          access_expires_at: new Date(Date.now() + 60 * 60 * 1000),
          refresh_expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          updated_at: new Date(),
        },
      });
      return NextResponse.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: refreshToken,
        scope: record.scopes.join(' '),
      }, { headers: { 'Cache-Control': 'no-store', Pragma: 'no-cache' } });
    }

    if (grantType === 'refresh_token') {
      if (!client.grant_types.includes('refresh_token')) {
        return NextResponse.json({ error: 'unauthorized_client' }, { status: 400 });
      }
      const refreshToken = String(params.refresh_token || '');
      const refreshTokenHash = hashSecret(refreshToken);
      const record = await prisma.mcp_oauth_grants.findFirst({
        where: {
          client_id: clientId,
          OR: [
            { refresh_token_hash: refreshTokenHash },
            { previous_refresh_token_hash: refreshTokenHash },
          ],
        },
      });
      if (record?.previous_refresh_token_hash === refreshTokenHash) {
        await prisma.mcp_oauth_grants.update({
          where: { id: record.id },
          data: { revoked_at: new Date(), updated_at: new Date() },
        });
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }
      if (!record || record.revoked_at || record.refresh_expires_at < new Date() || record.client_id !== clientId) {
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }
      if (record.scopes.some((scope) => !client.scopes.includes(scope))) {
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }
      const user = await prisma.users.findUnique({
        where: { id: record.user_id },
        select: { is_active: true, role: true },
      });
      if (!user?.is_active || (record.scopes.includes('admin:blog') && user.role !== 'admin')) {
        await prisma.mcp_oauth_grants.update({
          where: { id: record.id },
          data: { revoked_at: new Date(), updated_at: new Date() },
        });
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }

      const accessToken = generateAccessToken(record.user_id, record.scopes, clientId);
      const nextRefreshToken = `hkr_${crypto.randomBytes(32).toString('base64url')}`;
      const rotated = await prisma.mcp_oauth_grants.updateMany({
        where: {
          id: record.id,
          refresh_token_hash: refreshTokenHash,
          revoked_at: null,
          refresh_expires_at: { gt: new Date() },
        },
        data: {
          access_token_hash: hashSecret(accessToken),
          previous_refresh_token_hash: refreshTokenHash,
          refresh_token_hash: hashSecret(nextRefreshToken),
          access_expires_at: new Date(Date.now() + 60 * 60 * 1000),
          updated_at: new Date(),
        },
      });
      if (rotated.count !== 1) {
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }
      return NextResponse.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: nextRefreshToken,
        scope: record.scopes.join(' '),
      }, { headers: { 'Cache-Control': 'no-store', Pragma: 'no-cache' } });
    }

    return NextResponse.json({ error: 'unsupported_grant_type' }, { status: 400 });
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json({ error: 'invalid_request' }, { status: 413, headers: { 'Cache-Control': 'no-store' } });
    }
    if (error instanceof SyntaxError || (error instanceof Error && error.message === 'Duplicate form parameter.')) {
      return NextResponse.json({ error: 'invalid_request' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
    }
    console.error('MCP OAuth token endpoint failed:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
