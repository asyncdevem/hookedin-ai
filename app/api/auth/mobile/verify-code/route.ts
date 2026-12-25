import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { generateMobileAccessToken } from '@/lib/auth';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { logActivity } from '@/lib/admin-auth';
import {
  MOBILE_CODE_MAX_ATTEMPTS,
  MOBILE_REFRESH_EXPIRY_DAYS,
  generateRefreshToken,
  hashSecret,
  timingSafeEqualHex,
} from '@/lib/mobile-auth';
import { getUsageSummary } from '@/lib/plan-limits';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

const verifySchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  deviceName: z.string().trim().min(1).max(120).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const rateLimitResult = await checkRateLimit(req, 'mobileVerifyCode');
    if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
      return createRateLimitResponse(rateLimitResult.retryAfter);
    }

    const body = await req.json();
    const { email, code, deviceName } = verifySchema.parse(body);
    const normalizedEmail = email.toLowerCase();

    const user = await prisma.users.findFirst({
      where: {
        email: { equals: normalizedEmail, mode: 'insensitive' },
        is_active: true,
      },
      select: {
        id: true,
        email: true,
        name: true,
        niche: true,
        default_tone: true,
        role: true,
        avatar: true,
        email_verified: true,
        onboarding_completed: true,
        linkedin_access_token: true,
      },
    });

    const latestCode = await prisma.mobile_verification_codes.findFirst({
      where: {
        email: user ? user.email.toLowerCase() : normalizedEmail,
        consumed_at: null,
      },
      orderBy: { created_at: 'desc' },
    });

    const now = new Date();
    const candidateHash = hashSecret(`${normalizedEmail}:${code}`);

    if (!user || !latestCode || latestCode.expires_at <= now || latestCode.attempts >= MOBILE_CODE_MAX_ATTEMPTS) {
      if (user) {
        await logActivity(
          user.id,
          'mobile_login_failed',
          {
            reason: !latestCode
              ? 'no_active_code'
              : latestCode.expires_at <= now
                ? 'code_expired'
                : 'max_attempts_exceeded',
          },
          req
        );
      }
      return NextResponse.json(
        { error: 'Invalid or expired sign-in code. Request a new code.' },
        { status: 401 }
      );
    }

    const isMatch = timingSafeEqualHex(candidateHash, latestCode.code_hash);
    if (!isMatch) {
      const updated = await prisma.mobile_verification_codes.update({
        where: { id: latestCode.id },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      });
      const nextAttempts = updated.attempts;
      if (nextAttempts >= MOBILE_CODE_MAX_ATTEMPTS) {
        await prisma.mobile_verification_codes.updateMany({
          where: { id: latestCode.id, consumed_at: null },
          data: { consumed_at: now },
        });
      }
      await logActivity(
        user.id,
        'mobile_login_failed',
        { reason: 'wrong_code', attempts: nextAttempts },
        req
      );
      return NextResponse.json(
        {
          error:
            nextAttempts >= MOBILE_CODE_MAX_ATTEMPTS
              ? 'Too many incorrect attempts. Please request a new code.'
              : 'Invalid sign-in code. Please try again.',
        },
        { status: 401 }
      );
    }

    // Consume the code atomically (single-use)
    const consumed = await prisma.mobile_verification_codes.updateMany({
      where: { id: latestCode.id, consumed_at: null },
      data: { consumed_at: now },
    });
    if (consumed.count === 0) {
      return NextResponse.json(
        { error: 'This code has already been used. Request a new one.' },
        { status: 401 }
      );
    }

    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashSecret(refreshToken);
    const sessionId = crypto.randomUUID();
    const refreshExpiresAt = new Date(
      now.getTime() + MOBILE_REFRESH_EXPIRY_DAYS * 24 * 60 * 60 * 1000
    );
    const cleanDeviceName = deviceName || 'Android Companion App';

    await prisma.$transaction([
      prisma.users.update({
        where: { id: user.id },
        data: {
          email_verified: true,
          last_login_at: now,
        },
      }),
      prisma.mobile_sessions.create({
        data: {
          id: sessionId,
          user_id: user.id,
          device_name: cleanDeviceName,
          refresh_token_hash: refreshTokenHash,
          expires_at: refreshExpiresAt,
          last_used_at: now,
        },
      }),
    ]);

    const accessToken = generateMobileAccessToken(user.id, sessionId);
    const usage = await getUsageSummary(user.id);

    await logActivity(
      user.id,
      'mobile_login_success',
      { sessionId, deviceName: cleanDeviceName },
      req
    );

    return NextResponse.json({
      success: true,
      accessToken,
      token: accessToken, // compatibility alias
      refreshToken,
      expiresIn: 900, // 15 minutes
      sessionId,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        niche: user.niche,
        defaultTone: user.default_tone,
        role: user.role,
        avatar: user.avatar,
        subscriptionTier: usage?.tier ?? 'free',
        subscriptionStatus: usage?.status ?? 'inactive',
        isPaid: usage?.isPaid ?? false,
        usage,
        hasLinkedInAuth: !!user.linkedin_access_token,
        emailVerified: true,
        onboardingCompleted: user.onboarding_completed,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || 'Invalid verification payload' },
        { status: 400 }
      );
    }
    console.error('[mobile/verify-code] Error:', error);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
