import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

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
        subscriptionTier: true,
        subscriptionStatus: true,
        creditsRemaining: true,
        creditsTotal: true,
        creditsResetDate: true,
        subscriptionStartDate: true,
        subscriptionEndDate: true,
        stripeCustomerId: true,
        stripeSubscriptionId: true,
        createdAt: true,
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
      subscriptionStartDate: user.subscriptionStartDate || user.createdAt,
      creditsResetDate: user.creditsResetDate || (user.subscriptionTier !== 'free' ? nextMonth : null),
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
    
    if (tier) updateData.subscriptionTier = tier;
    if (status) updateData.subscriptionStatus = status;
    if (creditsTotal !== undefined) updateData.creditsTotal = creditsTotal;
    if (creditsRemaining !== undefined) updateData.creditsRemaining = creditsRemaining;
    if (creditsResetDate) updateData.creditsResetDate = new Date(creditsResetDate);
    if (subscriptionStartDate) updateData.subscriptionStartDate = new Date(subscriptionStartDate);
    if (subscriptionEndDate) updateData.subscriptionEndDate = new Date(subscriptionEndDate);
    if (stripeCustomerId) updateData.stripeCustomerId = stripeCustomerId;
    if (stripeSubscriptionId) updateData.stripeSubscriptionId = stripeSubscriptionId;

    const user = await prisma.users.update({
      where: { id: userId },
      data: updateData,
    });

    return NextResponse.json({ 
      success: true,
      user: {
        subscriptionTier: user.subscriptionTier,
        subscriptionStatus: user.subscriptionStatus,
        creditsRemaining: user.creditsRemaining,
        creditsTotal: user.creditsTotal,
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
        subscriptionTier: true,
        subscriptionStatus: true,
        creditsResetDate: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.subscriptionTier === 'free') {
      return NextResponse.json(
        { error: 'Cannot cancel free tier' },
        { status: 400 }
      );
    }

    if (user.subscriptionStatus === 'canceled') {
      return NextResponse.json(
        { error: 'Subscription already canceled' },
        { status: 400 }
      );
    }

    // Set subscription end date to the next reset date (end of current billing period)
    const subscriptionEndDate = user.creditsResetDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await prisma.users.update({
      where: { id: userId },
      data: {
        subscriptionStatus: 'canceled',
        subscriptionEndDate,
      },
    });

    // Log the cancellation
    await prisma.activity_logs.create({
      data: {
        userId,
        action: 'subscription_canceled',
        metadata: `User canceled ${user.subscriptionTier} subscription`,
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

