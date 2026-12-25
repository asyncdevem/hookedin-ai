import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { generateMobileAccessToken } from '@/lib/auth';
import { logActivity } from '@/lib/admin-auth';
import {
  MOBILE_REFRESH_EXPIRY_DAYS,
  generateRefreshToken,
  hashSecret,
} from '@/lib/mobile-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

const refreshSchema = z.object({
  refreshToken: z.string().min(20),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { refreshToken } = refreshSchema.parse(body);
    const tokenHash = hashSecret(refreshToken);
    const now = new Date();

    // Reuse detection: if an already-rotated refresh token is presented, revoke the session immediately.
    const reused = await prisma.mobile_sessions.findFirst({
      where: { previous_refresh_token_hash: tokenHash },
    });
    if (reused) {
      if (!reused.revoked_at) {
        await prisma.mobile_sessions.update({
          where: { id: reused.id },
          data: { revoked_at: now },
        });
        await logActivity(
          reused.user_id,
          'mobile_refresh_token_reuse_revoked',
          { sessionId: reused.id, deviceName: reused.device_name },
          req
        );
      }
      return NextResponse.json(
        { error: 'Session revoked due to refresh token reuse. Please sign in again.' },
        { status: 401 }
      );
    }

    const session = await prisma.mobile_sessions.findUnique({
      where: { refresh_token_hash: tokenHash },
      include: {
        users: {
          select: { id: true, is_active: true },
        },
      },
    });

    if (!session || session.revoked_at || session.expires_at <= now || !session.users?.is_active) {
      return NextResponse.json(
        { error: 'Invalid or expired session. Please sign in again.' },
        { status: 401 }
      );
    }

    const newRefreshToken = generateRefreshToken();
    const newRefreshHash = hashSecret(newRefreshToken);
    const newExpiresAt = new Date(
      now.getTime() + MOBILE_REFRESH_EXPIRY_DAYS * 24 * 60 * 60 * 1000
    );

    const updated = await prisma.mobile_sessions.updateMany({
      where: {
        id: session.id,
        refresh_token_hash: tokenHash,
        revoked_at: null,
      },
      data: {
        previous_refresh_token_hash: tokenHash,
        refresh_token_hash: newRefreshHash,
        last_used_at: now,
        expires_at: newExpiresAt,
      },
    });

    if (updated.count === 0) {
      return NextResponse.json(
        { error: 'Session could not be refreshed. Please sign in again.' },
        { status: 401 }
      );
    }

    const accessToken = generateMobileAccessToken(session.user_id, session.id);

    return NextResponse.json({
      success: true,
      accessToken,
      token: accessToken,
      refreshToken: newRefreshToken,
      expiresIn: 900,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid refresh token' }, { status: 400 });
    }
    console.error('[mobile/refresh] Error:', error);
    return NextResponse.json({ error: 'Failed to refresh session' }, { status: 500 });
  }
}
