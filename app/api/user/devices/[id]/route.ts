import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logActivity } from '@/lib/admin-auth';
import { getAuthFromRequest } from '@/lib/mobile-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

/**
 * DELETE /api/user/devices/[id]
 * Revokes a signed-in mobile companion session belonging to the current user.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = getAuthFromRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const session = await prisma.mobile_sessions.findFirst({
      where: { id, user_id: auth.userId },
      select: { id: true, device_name: true, revoked_at: true },
    });

    if (!session) {
      return NextResponse.json({ error: 'Device session not found' }, { status: 404 });
    }

    if (!session.revoked_at) {
      await prisma.mobile_sessions.update({
        where: { id },
        data: { revoked_at: new Date() },
      });
      await logActivity(
        auth.userId,
        'mobile_session_revoked',
        { sessionId: id, deviceName: session.device_name },
        req
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[devices] Error revoking device:', error);
    return NextResponse.json({ error: 'Failed to revoke device' }, { status: 500 });
  }
}
