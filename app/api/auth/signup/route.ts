import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { createVerificationToken, sendVerificationEmail } from '@/lib/verification';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { logError, createErrorResponse } from '@/lib/error-handler';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// SECURITY: Strong password requirements and input validation
const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email format').max(254, 'Email too long'),
  password: z.string()
    .min(12, 'Password must be at least 12 characters')
    .max(128, 'Password too long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
  name: z.string().min(1, 'Name cannot be empty').max(100, 'Name too long').optional(),
}).strict(); // Reject unknown fields

export async function POST(req: NextRequest) {
  try {
    // Check rate limit
    const rateLimitResult = await checkRateLimit(req, 'signup');
    if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
      return createRateLimitResponse(rateLimitResult.retryAfter);
    }

    const body = await req.json();
    const { email, password, name } = signupSchema.parse(body);

    const existing = await prisma.users.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'Email already registered' },
        { status: 400 }
      );
    }

    const hashedPassword = await hashPassword(password);
    const user = await prisma.users.create({
      data: {
        id: crypto.randomUUID(),
        email,
        password: hashedPassword,
        name,
        email_verified: false,
        updated_at: new Date(),
      },
    });

    // Generate and send verification token
    const verificationToken = await createVerificationToken(user.id);
    const emailResult = await sendVerificationEmail(user.email, verificationToken, user.name);

    if (!emailResult.success) {
      console.error('Failed to send verification email:', emailResult.error);
      // Don't fail signup if email fails - user can resend
    }

    return NextResponse.json({
      success: true,
      message: 'Account created! Please check your email to verify your account.',
      email: user.email,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    // SECURITY: Sanitize error messages in production
    logError('Signup', error);
    return createErrorResponse(error, 500, 'Signup failed');
  }
}

