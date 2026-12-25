import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashSecret, MCP_SCOPES } from '@/lib/mcp-oauth';

const registrationSchema = z.object({
  client_name: z.string().trim().min(1).max(200),
  redirect_uris: z.array(z.string().url()).min(1),
  grant_types: z.array(z.enum(['authorization_code', 'refresh_token'])).default(['authorization_code', 'refresh_token']),
  response_types: z.array(z.literal('code')).default(['code']),
  scope: z.string().optional(),
  token_endpoint_auth_method: z.enum(['none', 'client_secret_post']).default('none'),
});

export async function POST(req: NextRequest) {
  try {
    const data = registrationSchema.parse(await req.json());
    const clientId = `hkin_${crypto.randomBytes(18).toString('base64url')}`;
    const secret = data.token_endpoint_auth_method === 'client_secret_post'
      ? `hksec_${crypto.randomBytes(32).toString('base64url')}`
      : null;
    const scopes = data.scope
      ? data.scope.split(/\s+/).filter((scope) => (MCP_SCOPES as readonly string[]).includes(scope))
      : [...MCP_SCOPES];

    await prisma.mcp_oauth_clients.create({
      data: {
        id: crypto.randomUUID(),
        client_id: clientId,
        client_secret_hash: secret ? hashSecret(secret) : null,
        client_name: data.client_name,
        redirect_uris: data.redirect_uris,
        grant_types: data.grant_types,
        response_types: data.response_types,
        scopes,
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
      scope: scopes.join(' '),
      token_endpoint_auth_method: data.token_endpoint_auth_method,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'invalid_client_metadata', error_description: String(error) }, { status: 400 });
  }
}
