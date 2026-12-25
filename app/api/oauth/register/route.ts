import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashSecret, MCP_SCOPES, REQUIRED_MCP_SCOPE } from '@/lib/mcp-oauth';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { readLimitedBody, RequestBodyTooLargeError } from '@/lib/request-body';

const redirectUriSchema = z.string().url().refine((value) => {
  const uri = new URL(value);
  if (uri.username || uri.password || uri.hash) return false;
  if (uri.protocol === 'https:') return true;
  if (uri.protocol === 'http:') {
    return ['localhost', '127.0.0.1', '[::1]'].includes(uri.hostname);
  }
  return /^[a-z][a-z0-9+.-]*:$/i.test(uri.protocol) &&
    !['javascript:', 'data:', 'file:', 'blob:', 'about:', 'vbscript:'].includes(uri.protocol.toLowerCase());
}, 'Redirect URIs must use HTTPS, a loopback HTTP address, or a registered application scheme.');

const registrationSchema = z.object({
  client_name: z.string().trim().min(1).max(200),
  redirect_uris: z.array(redirectUriSchema).min(1).max(10),
  grant_types: z.array(z.enum(['authorization_code', 'refresh_token'])).default(['authorization_code', 'refresh_token']),
  response_types: z.array(z.literal('code')).default(['code']),
  scope: z.string().optional(),
  token_endpoint_auth_method: z.enum(['none', 'client_secret_post']).default('none'),
}).refine((data) =>
  data.grant_types.includes('authorization_code') &&
  data.response_types.includes('code'),
  'Authorization code and response type code are required.'
);

export async function POST(req: NextRequest) {
  const rateLimit = await checkRateLimit(req, 'oauthRegister');
  if (!rateLimit.allowed && rateLimit.retryAfter) return createRateLimitResponse(rateLimit.retryAfter);

  try {
    if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return NextResponse.json({ error: 'invalid_client_metadata' }, { status: 415 });
    }
    const data = registrationSchema.parse(JSON.parse(await readLimitedBody(req, 64 * 1024)));
    const clientId = `hkin_${crypto.randomBytes(18).toString('base64url')}`;
    const secret = data.token_endpoint_auth_method === 'client_secret_post'
      ? `hksec_${crypto.randomBytes(32).toString('base64url')}`
      : null;
    const parsedScopes = data.scope?.split(/\s+/).filter(Boolean) || [
      'posts:read',
      'posts:write',
      'linkedin:publish',
      'schedule:write',
    ];
    // Read access is required for every grant, so every client must be allowed to request it.
    const requestedScopes = parsedScopes.includes(REQUIRED_MCP_SCOPE)
      ? parsedScopes
      : [REQUIRED_MCP_SCOPE, ...parsedScopes];
    if (
      new Set(requestedScopes).size !== requestedScopes.length ||
      requestedScopes.some((scope) => !(MCP_SCOPES as readonly string[]).includes(scope))
    ) {
      return NextResponse.json({ error: 'invalid_scope' }, { status: 400 });
    }

    await prisma.mcp_oauth_clients.create({
      data: {
        id: crypto.randomUUID(),
        client_id: clientId,
        client_secret_hash: secret ? hashSecret(secret) : null,
        client_name: data.client_name,
        redirect_uris: data.redirect_uris,
        grant_types: data.grant_types,
        response_types: data.response_types,
        scopes: requestedScopes,
        token_endpoint_auth_method: data.token_endpoint_auth_method,
        updated_at: new Date(),
      },
    });

    return NextResponse.json({
      client_id: clientId,
      ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
      client_name: data.client_name,
      redirect_uris: data.redirect_uris,
      grant_types: data.grant_types,
      response_types: data.response_types,
      scope: requestedScopes.join(' '),
      token_endpoint_auth_method: data.token_endpoint_auth_method,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json({ error: 'invalid_client_metadata' }, { status: 413 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: 'invalid_client_metadata' }, { status: 400 });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'invalid_client_metadata' }, { status: 400 });
    }
    console.error('MCP OAuth client registration failed:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
