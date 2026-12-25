import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  checkKeyedRateLimit,
  checkRateLimit,
  createRateLimitResponse,
} from '@/lib/rate-limit';
import { sendEmail, getMobileLoginCodeEmailTemplate } from '@/lib/email';
import {
  MOBILE_CODE_EXPIRY_MINUTES,
  generateSixDigitCode,
  hashSecret,
} from '@/lib/mobile-auth';
import { logActivity } from '@/lib/admin-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

const requestSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
});

const GENERIC_SUCCESS = {
  success: true,
  message: 'If an active account exists for this email, we sent a 6-digit sign-in code.',
};

export async function POST(req: NextRequest) {
  try {
    // 1. Per-IP rate limit
    const ipLimit = await checkRateLimit(req, 'mobileRequestCodeIp');
    if (!ipLimit.allowed && ipLimit.retryAfter) {
      return createRateLimitResponse(ipLimit.retryAfter);
    }

    const body = await req.json();
    const { email } = requestSchema.parse(body);
    const normalizedEmail = email.toLowerCase();

    // 2. Per-email rate limit
    const emailLimit = await checkKeyedRateLimit('mobileRequestCodeEmail', normalizedEmail);
    if (!emailLimit.allowed && emailLimit.retryAfter) {
      return createRateLimitResponse(emailLimit.retryAfter);
    }

    // 3. Ensure email service is configured in production
    if (process.env.NODE_ENV === 'production' && !process.env.RESEND_API_KEY) {
      return NextResponse.json(
        {
          error: 'Email sign-in is temporarily unavailable because email delivery is not configured on this server.',
          code: 'email_not_configured',
        },
        { status: 503 }
      );
    }

    const user = await prisma.users.findFirst({
      where: {
        email: { equals: normalizedEmail, mode: 'insensitive' },
        is_active: true,
      },
      select: { id: true, email: true, name: true },
    });

    // Always return the same generic success message to prevent account enumeration.
    if (!user) {
      return NextResponse.json(GENERIC_SUCCESS);
    }

    const code = generateSixDigitCode();
    const codeHash = hashSecret(`${user.email.toLowerCase()}:${code}`);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + MOBILE_CODE_EXPIRY_MINUTES * 60 * 1000);

    // Replace any previous unused codes for this email
    await prisma.$transaction([
      prisma.mobile_verification_codes.updateMany({
        where: {
          email: user.email.toLowerCase(),
          consumed_at: null,
        },
        data: { consumed_at: now },
      }),
      prisma.mobile_verification_codes.create({
        data: {
          id: crypto.randomUUID(),
          email: user.email.toLowerCase(),
          code_hash: codeHash,
          expires_at: expiresAt,
          attempts: 0,
        },
      }),
    ]);

    const template = getMobileLoginCodeEmailTemplate(code, user.name);
    const emailResult = await sendEmail({
      to: user.email,
      subject: 'Your HookedIn mobile sign-in code',
      html: template.html,
      text: template.text,
      requireDelivery: true,
    });

    if (!emailResult.success) {
      if (emailResult.code === 'email_not_configured') {
        return NextResponse.json(
          { error: emailResult.error, code: 'email_not_configured' },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: 'Could not send sign-in code. Please try again.' },
        { status: 502 }
      );
    }

    await logActivity(user.id, 'mobile_code_requested', { email: user.email }, req);
    return NextResponse.json(GENERIC_SUCCESS);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || 'Invalid email' },
        { status: 400 }
      );
    }
    console.error('[mobile/request-code] Error:', error);
    return NextResponse.json({ error: 'Could not process request' }, { status: 500 });
  }
}
