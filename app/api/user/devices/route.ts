import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthFromRequest } from '@/lib/mobile-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

/**
 * GET /api/user/devices
 * Lists active signed-in mobile companion sessions for the current user.
 */
export async function GET(req: NextRequest) {
  const auth = getAuthFromRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const now = new Date();
    const sessions = await prisma.mobile_sessions.findMany({
      where: {
        user_id: auth.userId,
        revoked_at: null,
        expires_at: { gt: now },
      },
      orderBy: { last_used_at: 'desc' },
      select: {
        id: true,
        device_name: true,
        created_at: true,
        last_used_at: true,
        expires_at: true,
      },
    });

    return NextResponse.json({
      devices: sessions.map((s) => ({
        id: s.id,
        deviceName: s.device_name,
        createdAt: s.created_at,
        lastUsedAt: s.last_used_at,
        expiresAt: s.expires_at,
        isCurrent: auth.sessionId === s.id,
      })),
    });
  } catch (error) {
    console.error('[devices] Error listing devices:', error);
    return NextResponse.json({ error: 'Failed to load devices' }, { status: 500 });
  }
}
