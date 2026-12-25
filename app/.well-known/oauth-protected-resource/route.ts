import { NextRequest, NextResponse } from 'next/server';
import { getPublicAppOrigin } from '@/lib/mcp-oauth';

export async function GET(req: NextRequest) {
  const origin = getPublicAppOrigin(req);
  return NextResponse.json({
    resource: `${origin}/api/mcp`,
    authorization_servers: [origin],
    bearer_methods_supported: ['header'],
    scopes_supported: ['posts:read', 'posts:write', 'linkedin:publish', 'schedule:write', 'admin:blog'],
  });
}
