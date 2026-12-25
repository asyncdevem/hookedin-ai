import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyPassword, generateToken } from '@/lib/auth';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { logError, createErrorResponse } from '@/lib/error-handler';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string(),
});

export async function POST(req: NextRequest) {
  try {
    // Check rate limit
    const rateLimitResult = await checkRateLimit(req, 'login');
    if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
      return createRateLimitResponse(rateLimitResult.retryAfter);
    }

    const body = await req.json();
    const { email, password } = loginSchema.parse(body);

    // SECURITY: Use explicit select to avoid loading sensitive fields
    const user = await prisma.users.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: {
        id: true,
        email: true,
        password: true,
        is_active: true,
        email_verified: true,
        name: true,
        niche: true,
        default_tone: true,
        role: true,
        avatar: true,
        subscription_tier: true,
        subscription_status: true,
        credits_remaining: true,
        credits_total: true,
        credits_reset_date: true,
        linkedin_access_token: true, // Only for boolean check
        onboarding_completed: true,
      }
    });
    
    // SECURITY: Constant-time comparison - always run bcrypt even if user doesn't exist
    // This prevents timing attacks that could enumerate valid email addresses
    const dummyHash = '$2a$10$N9qo8uLOickgx2ZMRZoMye.IPI6Kvp5Xtjzp4CjXQOHKyp4mW6J1a'; // Pre-generated bcrypt hash
    const passwordToCheck = user?.password || dummyHash;
    const valid = await verifyPassword(password, passwordToCheck);
    
    if (!user || !user.is_active || (user.password && !valid)) {
      // Generic error message - don't reveal which condition failed
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    // Check if user signed up with OAuth (no password)
    if (!user.password) {
      return NextResponse.json(
        { error: 'This account uses social login. Please sign in with GitHub or LinkedIn.' },
        { status: 401 }
      );
    }

    if (!user.email_verified) {
      return NextResponse.json(
        {
          error: 'Verify your email first. Use the link we sent you, or get a new one.',
          requiresVerification: true,
        },
        { status: 401 }
      );
    }

    await prisma.users.update({
      where: { id: user.id },
      data: { last_login_at: new Date() },
    });

    const token = generateToken(user.id);

    // Check if LinkedIn is connected
    const requiresLinkedIn = !user.linkedin_access_token;
    
    // Determine redirect based on user status
    // Admins go to dashboard by default (they can access /admin anytime via navigation)
    let redirectTo = '/dashboard';
    if (requiresLinkedIn) {
      redirectTo = '/connect-linkedin';
    } else if (!user.onboarding_completed) {
      redirectTo = '/onboarding';
    }

    // SECURITY: Set token in httpOnly cookie with SameSite for CSRF protection
    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        niche: user.niche,
        defaultTone: user.default_tone,
        role: user.role,
        avatar: user.avatar,
        subscriptionTier: user.subscription_tier,
        subscriptionStatus: user.subscription_status,
        creditsRemaining: user.credits_remaining || 0,
        creditsTotal: user.credits_total || 0,
        creditsResetDate: user.credits_reset_date,
        isPaid: user.subscription_tier !== 'free' && user.subscription_status === 'active',
        hasLinkedInAuth: !!user.linkedin_access_token,
        emailVerified: user.email_verified,
        onboardingCompleted: user.onboarding_completed,
      },
      requiresLinkedIn,
      redirectTo,
      token, // Still include in response for backward compatibility
    });

    // Set httpOnly cookie with CSRF protection
    response.cookies.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: '/',
    });

    return response;
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    // SECURITY: Sanitize error messages in production
    logError('Login', error);
    return createErrorResponse(error, 500, 'Login failed');
  }
}

