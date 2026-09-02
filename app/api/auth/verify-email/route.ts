import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyEmailToken } from '@/lib/verification';
import { generateToken } from '@/lib/auth';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const verifySchema = z.object({
  token: z.string().uuid(),
});

export async function POST(req: NextRequest) {
  try {
    // Check rate limit
    const rateLimitResult = await checkRateLimit(req, 'verification');
    if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
      return createRateLimitResponse(rateLimitResult.retryAfter);
    }

    const body = await req.json();
    const { token } = verifySchema.parse(body);

    const result = await verifyEmailToken(token);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 400 }
      );
    }

    // Generate login token for the user
    const authToken = generateToken(result.userId!);

    return NextResponse.json({
      success: true,
      message: result.alreadyVerified 
        ? 'Email is already verified' 
        : 'Email verified successfully',
      token: authToken,
      userId: result.userId,
      alreadyVerified: result.alreadyVerified,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json(
      { error: 'Failed to verify email' },
      { status: 500 }
    );
  }
}

