import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendEmail, getPasswordResetEmailTemplate } from '@/lib/email';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import crypto from 'crypto';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


/**
 * POST /api/auth/forgot-password
 * Send password reset email with secure token
 */
export async function POST(req: NextRequest) {
  // Rate limit: 3 password reset requests per hour
  const rateLimitResult = await checkRateLimit(req, 'passwordReset');
  if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
    return createRateLimitResponse(rateLimitResult.retryAfter);
  }

  try {
    const { email } = await req.json();

    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      );
    }

    // Find user by email
    const user = await prisma.users.findUnique({
      where: { email: email.toLowerCase() },
      select: {
        id: true,
        email: true,
        name: true,
        password: true,
      },
    });

    // Always return success to prevent email enumeration
    // Don't reveal if email exists or not
    if (!user) {
      console.log(`[Forgot Password] Email not found: ${email}`);
      return NextResponse.json({
        success: true,
        message: 'If an account exists with this email, you will receive a password reset link.',
      });
    }

    // Check if user has a password (not OAuth-only account)
    if (!user.password) {
      console.log(`[Forgot Password] OAuth-only account: ${email}`);
      // Still return success but don't send email
      return NextResponse.json({
        success: true,
        message: 'If an account exists with this email, you will receive a password reset link.',
      });
    }

    // Generate secure reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Store hashed token in database
    await prisma.users.update({
      where: { id: user.id },
      data: {
        reset_token: resetTokenHash,
        reset_token_expiry: resetTokenExpiry,
      },
    });

    // Send reset email
    const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL}/reset-password?token=${resetToken}`;
    const { html, text } = getPasswordResetEmailTemplate(resetUrl, user.name);

    await sendEmail({
      to: user.email,
      subject: 'Reset your password - HookedIn',
      html,
      text,
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: user.id,
        action: 'password_reset_requested',
        metadata: JSON.stringify({ email: user.email }),
      },
    });

    console.log(`[Forgot Password] Reset email sent to: ${email}`);

    return NextResponse.json({
      success: true,
      message: 'If an account exists with this email, you will receive a password reset link.',
    });
  } catch (error) {
    console.error('[Forgot Password] Error:', error);
    return NextResponse.json(
      { error: 'Failed to process request' },
      { status: 500 }
    );
  }
}

