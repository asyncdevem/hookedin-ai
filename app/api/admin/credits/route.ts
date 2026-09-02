import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-auth';
import { addCredits } from '@/lib/credits';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const addCreditsSchema = z.object({
  userId: z.string(),
  amount: z.number().int().positive(),
  reason: z.string().min(1),
});

/**
 * POST /api/admin/credits
 * Add credits to a user's account (admin only)
 */
export async function POST(req: NextRequest) {
  try {
    // Verify admin authentication
    const adminId = await verifyAdmin(req);
    if (!adminId) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { userId, amount, reason } = addCreditsSchema.parse(body);

    // Verify user exists
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Add credits
    const result = await addCredits(userId, amount, reason, adminId);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Added ${amount} credits to ${user.email}`,
      creditsRemaining: result.creditsRemaining,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.issues },
        { status: 400 }
      );
    }
    console.error('Admin add credits error:', error);
    return NextResponse.json(
      { error: 'Failed to add credits' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/admin/credits?userId=xxx
 * Get user's credit history (admin only)
 */
export async function GET(req: NextRequest) {
  try {
    // Verify admin authentication
    const adminId = await verifyAdmin(req);
    if (!adminId) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID required' },
        { status: 400 }
      );
    }

    // Get user's current credits
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        credits_remaining: true,
        credits_total: true,
        credits_reset_date: true,
        subscription_tier: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Get credit activity logs
    const creditLogs = await prisma.activity_logs.findMany({
      where: {
        user_id: userId,
        action: {
          in: ['credit_deducted', 'credit_added', 'credits_reset'],
        },
      },
      orderBy: { created_at: 'desc' },
      take: 50,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        creditsRemaining: user.credits_remaining,
        creditsTotal: user.credits_total,
        creditsResetDate: user.credits_reset_date,
        subscriptionTier: user.subscription_tier,
      },
      creditHistory: creditLogs.map(log => ({
        id: log.id,
        action: log.action,
        metadata: log.metadata ? JSON.parse(log.metadata) : null,
        createdAt: log.created_at,
      })),
    });
  } catch (error) {
    console.error('Admin get credits error:', error);
    return NextResponse.json(
      { error: 'Failed to get credit history' },
      { status: 500 }
    );
  }
}

