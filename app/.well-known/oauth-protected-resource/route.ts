import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  return NextResponse.json({
    resource: `${origin}/api/mcp`,
    authorization_servers: [origin],
    bearer_methods_supported: ['header'],
    scopes_supported: ['posts:read', 'posts:write', 'linkedin:publish', 'schedule:write', 'admin:blog'],
  });
}
