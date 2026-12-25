import { NextRequest, NextResponse } from 'next/server';
import { getPublicAppOrigin } from '@/lib/mcp-oauth';

export async function GET(req: NextRequest) {
  const origin = getPublicAppOrigin(req);
  return NextResponse.json({
    issuer: origin,
    authorization_endpoint: `${origin}/api/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    revocation_endpoint: `${origin}/api/oauth/revoke`,
    scopes_supported: ['posts:read', 'posts:write', 'linkedin:publish', 'schedule:write', 'admin:blog'],
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
  });
}
