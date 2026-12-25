import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { generateAccessToken, hashSecret, verifyPkceS256 } from '@/lib/mcp-oauth';

async function readParams(req: NextRequest) {
  if ((req.headers.get('content-type') || '').includes('application/json')) return await req.json();
  return Object.fromEntries(await req.formData());
}

export async function POST(req: NextRequest) {
  try {
    const params = await readParams(req);
    const grantType = params.grant_type;
    const clientId = String(params.client_id || '');
    const clientSecret = params.client_secret ? String(params.client_secret) : null;
    const client = await prisma.mcp_oauth_clients.findUnique({ where: { client_id: clientId } });
    if (!client) return NextResponse.json({ error: 'invalid_client' }, { status: 401 });
    if (client.token_endpoint_auth_method === 'client_secret_post') {
      if (!clientSecret || client.client_secret_hash !== hashSecret(clientSecret)) {
        return NextResponse.json({ error: 'invalid_client' }, { status: 401 });
      }
    }

    if (grantType === 'authorization_code') {
      const code = String(params.code || '');
      const redirectUri = String(params.redirect_uri || '');
      const verifier = String(params.code_verifier || '');
      const record = await prisma.mcp_oauth_codes.findUnique({ where: { code_hash: hashSecret(code) } });
      if (!record || record.expires_at < new Date() || record.client_id !== clientId || record.redirect_uri !== redirectUri) {
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }
      if (!verifier || !verifyPkceS256(verifier, record.code_challenge)) {
        return NextResponse.json({ error: 'invalid_grant', error_description: 'Invalid PKCE verifier' }, { status: 400 });
      }

      await prisma.mcp_oauth_codes.delete({ where: { id: record.id } });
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
      });
    }

    if (grantType === 'refresh_token') {
      const refreshToken = String(params.refresh_token || '');
      const record = await prisma.mcp_oauth_grants.findUnique({ where: { refresh_token_hash: hashSecret(refreshToken) } });
      if (!record || record.revoked_at || record.refresh_expires_at < new Date() || record.client_id !== clientId) {
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }

      const accessToken = generateAccessToken(record.user_id, record.scopes, clientId);
      const nextRefreshToken = `hkr_${crypto.randomBytes(32).toString('base64url')}`;
      await prisma.mcp_oauth_grants.update({
        where: { id: record.id },
        data: {
          access_token_hash: hashSecret(accessToken),
          refresh_token_hash: hashSecret(nextRefreshToken),
          access_expires_at: new Date(Date.now() + 60 * 60 * 1000),
          refresh_expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          updated_at: new Date(),
        },
      });
      return NextResponse.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: nextRefreshToken,
        scope: record.scopes.join(' '),
      });
    }

    return NextResponse.json({ error: 'unsupported_grant_type' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: 'server_error', error_description: String(error) }, { status: 500 });
  }
}
