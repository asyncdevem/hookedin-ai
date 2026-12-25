import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logActivity } from '@/lib/admin-auth';
import { getAuthFromRequest, hashSecret } from '@/lib/mobile-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let refreshToken: string | undefined;
    try {
      const body = await req.json();
      if (typeof body?.refreshToken === 'string') {
        refreshToken = body.refreshToken;
      }
    } catch {
      // Empty body allowed when logging out with bearer token carrying sessionId
    }

    const now = new Date();
    let revokedCount = 0;

    if (auth.sessionId) {
      const res = await prisma.mobile_sessions.updateMany({
        where: { id: auth.sessionId, user_id: auth.userId, revoked_at: null },
        data: { revoked_at: now },
      });
      revokedCount = res.count;
    } else if (refreshToken) {
      const hash = hashSecret(refreshToken);
      const res = await prisma.mobile_sessions.updateMany({
        where: {
          user_id: auth.userId,
          OR: [{ refresh_token_hash: hash }, { previous_refresh_token_hash: hash }],
          revoked_at: null,
        },
        data: { revoked_at: now },
      });
      revokedCount = res.count;
    }

    await logActivity(
      auth.userId,
      'mobile_logout',
      { sessionId: auth.sessionId ?? null, revokedCount },
      req
    );

    return NextResponse.json({ success: true, revoked: revokedCount > 0 });
  } catch (error) {
    console.error('[mobile/logout] Error:', error);
    return NextResponse.json({ error: 'Failed to log out' }, { status: 500 });
  }
}
