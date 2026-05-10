import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { getSubscriptionInfo } from '@/lib/subscription';

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

/**
 * GET /api/user/subscription
 * Fetch current user's subscription status
 */
export async function GET(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        subscriptionTier: true,
        subscriptionStatus: true,
        subscriptionEndsAt: true,
        stripeCustomerId: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const subscriptionInfo = getSubscriptionInfo(
      user.subscriptionTier,
      user.subscriptionStatus,
      user.subscriptionEndsAt
    );

    return NextResponse.json({
      ...subscriptionInfo,
      stripeCustomerId: user.stripeCustomerId,
    });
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
    const { tier, status, endsAt, stripeCustomerId, stripeSubscriptionId } = body;

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        subscriptionTier: tier,
        subscriptionStatus: status,
        subscriptionEndsAt: endsAt ? new Date(endsAt) : null,
        stripeCustomerId,
        stripeSubscriptionId,
      },
    });

    const subscriptionInfo = getSubscriptionInfo(
      user.subscriptionTier,
      user.subscriptionStatus,
      user.subscriptionEndsAt
    );

    return NextResponse.json(subscriptionInfo);
  } catch (error) {
    console.error('Error updating subscription:', error);
    return NextResponse.json(
      { error: 'Failed to update subscription' },
      { status: 500 }
    );
  }
}
