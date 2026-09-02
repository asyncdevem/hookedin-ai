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

/**
 * POST /api/user/subscription
 * Update subscription (for webhook handlers or admin)
 */
export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { 
      tier, 
      status, 
      creditsTotal,
      creditsRemaining,
      creditsResetDate,
      subscriptionStartDate,
      subscriptionEndDate,
      stripeCustomerId, 
      stripeSubscriptionId 
    } = body;

    const updateData: any = {};
    
    if (tier) updateData.subscription_tier = tier;
    if (status) updateData.subscription_status = status;
    if (creditsTotal !== undefined) updateData.credits_total = creditsTotal;
    if (creditsRemaining !== undefined) updateData.credits_remaining = creditsRemaining;
    if (creditsResetDate) updateData.credits_reset_date = new Date(creditsResetDate);
    if (subscriptionStartDate) updateData.subscription_start_date = new Date(subscriptionStartDate);
    if (subscriptionEndDate) updateData.subscription_end_date = new Date(subscriptionEndDate);
    if (stripeCustomerId) updateData.stripe_customer_id = stripeCustomerId;
    if (stripeSubscriptionId) updateData.stripe_subscription_id = stripeSubscriptionId;

    const user = await prisma.users.update({
      where: { id: userId },
      data: updateData,
    });

    return NextResponse.json({ 
      success: true,
      user: {
        subscriptionTier: user.subscription_tier,
        subscriptionStatus: user.subscription_status,
        creditsRemaining: user.credits_remaining,
        creditsTotal: user.credits_total,
      }
    });
  } catch (error) {
    console.error('Error updating subscription:', error);
    return NextResponse.json(
      { error: 'Failed to update subscription' },
      { status: 500 }
    );
  }
}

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

    // Set subscription end date to the next reset date (end of current billing period)
    const subscriptionEndDate = user.credits_reset_date || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await prisma.users.update({
      where: { id: userId },
      data: {
        subscription_status: 'canceled',
        subscription_end_date: subscriptionEndDate,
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

