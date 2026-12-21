import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

/**
 * GET /api/user/subscription
 * Fetch current user's subscription status with full details
 */
export async function GET(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        subscription_tier: true,
        subscription_status: true,
        credits_remaining: true,
        credits_total: true,
        credits_reset_date: true,
        subscription_start_date: true,
        subscription_end_date: true,
        stripe_customer_id: true,
        stripe_subscription_id: true,
        created_at: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Provide default values if dates are not set
    const now = new Date();
    const nextMonth = new Date(now);
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    const userData = {
      ...user,
      subscriptionStartDate: user.subscription_start_date || user.created_at,
      creditsResetDate: user.credits_reset_date || (user.subscription_tier !== 'free' ? nextMonth : null),
    };

    return NextResponse.json({ user: userData });
  } catch (error) {
    console.error('Error fetching subscription:', error);
    return NextResponse.json(
      { error: 'Failed to fetch subscription' },
      { status: 500 }
    );
  }
}

// SECURITY: There is deliberately no POST handler. A previous version let any
// signed-in user set their own tier, status and credit balance. Plan changes
// happen only through admin payment approval, trials, coupons and (later)
// verified payment-provider webhooks.

/**
 * DELETE /api/user/subscription
 * Cancel subscription (sets status to canceled, keeps access until end date)
 */
export async function DELETE(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        subscription_tier: true,
        subscription_status: true,
        credits_reset_date: true,
        subscription_end_date: true,
        subscription_ends_at: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.subscription_tier === 'free') {
      return NextResponse.json(
        { error: 'Cannot cancel free tier' },
        { status: 400 }
      );
    }

    if (user.subscription_status === 'canceled') {
      return NextResponse.json(
        { error: 'Subscription already canceled' },
        { status: 400 }
      );
    }

    // Keep the period the customer already paid for. Only fall back to the
    // credit reset date when no end date was ever recorded.
    const subscriptionEndDate =
      user.subscription_end_date ||
      user.subscription_ends_at ||
      user.credits_reset_date ||
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await prisma.users.update({
      where: { id: userId },
      data: {
        subscription_status: 'canceled',
        subscription_end_date: subscriptionEndDate,
        subscription_ends_at: subscriptionEndDate,
      },
    });

    // Log the cancellation
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: userId,
        action: 'subscription_canceled',
        metadata: `User canceled ${user.subscription_tier} subscription`,
      },
    });

    return NextResponse.json({ 
      success: true,
      message: 'Subscription canceled successfully',
      accessUntil: subscriptionEndDate,
    });
  } catch (error) {
    console.error('Error canceling subscription:', error);
    return NextResponse.json(
      { error: 'Failed to cancel subscription' },
      { status: 500 }
    );
  }
}

