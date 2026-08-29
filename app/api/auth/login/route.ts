import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyPassword, generateToken } from '@/lib/auth';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';

const loginSchema = z.object({
  email: z.string().email(),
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

    const user = await prisma.users.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: 'Account is deactivated' },
        { status: 403 }
      );
    }

    // Check if user signed up with OAuth (no password)
    if (!user.password) {
      return NextResponse.json(
        { error: 'This account uses social login. Please sign in with GitHub or LinkedIn.' },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.password);
    if (!valid) {
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    // Check if email is verified
    if (!user.email_verified) {
      return NextResponse.json({
        error: 'Email not verified',
        requiresVerification: true,
        email: user.email,
      }, { status: 403 });
    }

    await prisma.users.update({
      where: { id: user.id },
      data: { last_login_at: new Date() },
    });

    const token = generateToken(user.id);

    // Check if LinkedIn is connected
    const requiresLinkedIn = !user.linkedin_access_token;
    const redirectTo = requiresLinkedIn ? '/connect-linkedin' : 
                       user.onboarding_completed ? '/dashboard' : '/onboarding';

    return NextResponse.json({
      token,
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
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}

