import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


/**
 * POST /api/auth/reset-password
 * Reset password using secure token
 */
export async function POST(req: NextRequest) {
  // Rate limit: 5 reset attempts per 15 min (brute force protection)
  const rateLimitResult = await checkRateLimit(req, 'passwordResetComplete');
  if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
    return createRateLimitResponse(rateLimitResult.retryAfter);
  }

  try {
    const { token, password } = await req.json();

    if (!token || !password) {
      return NextResponse.json(
        { error: 'Token and password are required' },
        { status: 400 }
      );
    }

    // Validate password strength
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long' },
        { status: 400 }
      );
    }

    // Hash the token to match database
    const resetTokenHash = crypto.createHash('sha256').update(token).digest('hex');

    // Find user with valid reset token
    const user = await prisma.users.findFirst({
      where: {
        reset_token: resetTokenHash,
        reset_token_expiry: {
          gt: new Date(), // Token not expired
        },
      },
      select: {
        id: true,
        email: true,
        name: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid or expired reset token' },
        { status: 400 }
      );
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update password and clear reset token
    await prisma.users.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        reset_token: null,
        reset_token_expiry: null,
      },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: user.id,
        action: 'password_reset_completed',
        metadata: JSON.stringify({ email: user.email }),
      },
    });

    console.log(`[Reset Password] Password reset successful for: ${user.email}`);

    return NextResponse.json({
      success: true,
      message: 'Password reset successfully. You can now login with your new password.',
    });
  } catch (error) {
    console.error('[Reset Password] Error:', error);
    return NextResponse.json(
      { error: 'Failed to reset password' },
      { status: 500 }
    );
  }
}

