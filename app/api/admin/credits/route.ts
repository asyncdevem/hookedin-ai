import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-auth';
import { getUsageSummary } from '@/lib/plan-limits';
import { prisma } from '@/lib/prisma';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/credits
 * Credits as a currency have been retired in favor of monthly plan limits.
 */
export async function POST(req: NextRequest) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json(
      { error: 'Unauthorized - Admin access required' },
      { status: 401 }
    );
  }

  return NextResponse.json(
    {
      error: 'Credits as a currency have been retired. Users now have monthly AI generation limits defined by their plan (Free: 15, Pro: 150, Business: 500). Grant a Pro or Business trial instead.',
      code: 'credits_retired',
    },
    { status: 410 }
  );
}

/**
 * GET /api/admin/credits?userId=xxx
 * Returns the user's current monthly usage and historical credit logs.
 */
export async function GET(req: NextRequest) {
  try {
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
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        subscription_tier: true,
        ai_generations_used: true,
        ai_generations_reset_at: true,
        scheduled_posts_count: true,
        scheduled_posts_reset_at: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const usage = await getUsageSummary(userId);
    const logs = await prisma.activity_logs.findMany({
      where: {
        user_id: userId,
        action: {
          in: ['generate_post', 'credit_deducted', 'credit_added', 'credits_reset', 'plan_account_limit_enforced'],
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
        subscriptionTier: usage?.tier ?? user.subscription_tier,
        usage,
      },
      history: logs.map((log) => ({
        id: log.id,
        action: log.action,
        metadata: log.metadata ? JSON.parse(log.metadata) : null,
        createdAt: log.created_at,
      })),
    });
  } catch (error) {
    console.error('Admin get usage error:', error);
    return NextResponse.json({ error: 'Failed to get usage history' }, { status: 500 });
  }
}
