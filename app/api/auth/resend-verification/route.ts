import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { resendVerificationEmail } from '@/lib/verification';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const resendSchema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  try {
    // Check rate limit
    const rateLimitResult = await checkRateLimit(req, 'resendVerification');
    if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
      return createRateLimitResponse(rateLimitResult.retryAfter);
    }

    const body = await req.json();
    const { email } = resendSchema.parse(body);

    const result = await resendVerificationEmail(email);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json(
      { error: 'Failed to resend verification email' },
      { status: 500 }
    );
  }
}

