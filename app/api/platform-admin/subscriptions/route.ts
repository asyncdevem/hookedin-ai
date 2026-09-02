import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { withPlatformAdmin, logPlatformAdminAction } from '@/lib/platform-admin-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


/**
 * GET /api/platform-admin/subscriptions
 * Fetch all users with subscription details
 */
export async function GET(request: NextRequest) {
  return withPlatformAdmin(request, async (req, user) => {
    try {
      const users = await prisma.users.findMany({
        select: {
          id: true,
          email: true,
          name: true,
          subscription_tier: true,
          subscription_status: true,
          billing_period: true,
          subscription_start_date: true,
          subscription_end_date: true,
          credits_remaining: true,
          credits_total: true,
          scheduling_limit: true,
          scheduled_posts_count: true,
          is_active: true,
          created_at: true,
          last_login_at: true,
        },
        orderBy: {
          created_at: 'desc',
        },
      });

      return NextResponse.json({ users });
    } catch (error) {
      console.error('Failed to fetch users:', error);
      return NextResponse.json(
        { error: 'Failed to fetch users' },
        { status: 500 }
      );
    }
  });
}

/**
 * POST /api/platform-admin/subscriptions
 * Create, renew, or upgrade subscriptions manually
 */
export async function POST(request: NextRequest) {
  return withPlatformAdmin(request, async (req, adminUser) => {
    try {
      const body = await req.json();
      const { action, userId, tier, billingPeriod, startDate, credits } = body;

      if (!action || !['create', 'renew', 'upgrade'].includes(action)) {
        return NextResponse.json(
          { error: 'Invalid action. Must be create, renew, or upgrade' },
          { status: 400 }
        );
      }

      if (!userId || !tier || !billingPeriod || !startDate) {
        return NextResponse.json(
          { error: 'Missing required fields: userId, tier, billingPeriod, startDate' },
          { status: 400 }
        );
      }

      // Validate tier
      const validTiers = ['free', 'byok', 'starter', 'pro', 'business'];
      if (!validTiers.includes(tier)) {
        return NextResponse.json(
          { error: 'Invalid tier' },
          { status: 400 }
        );
      }

      // Validate billing period
      const validPeriods = ['monthly', 'quarterly', 'biannual', 'annual'];
      if (!validPeriods.includes(billingPeriod)) {
        return NextResponse.json(
          { error: 'Invalid billing period' },
          { status: 400 }
        );
      }

      // Check if user exists
      const targetUser = await prisma.users.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          subscription_tier: true,
          subscription_end_date: true,
        },
      });

      if (!targetUser) {
        return NextResponse.json(
          { error: 'User not found' },
          { status: 404 }
        );
      }

      // Calculate end date based on billing period
      const start = new Date(startDate);
      const endDate = new Date(start);
      
      switch (billingPeriod) {
        case 'monthly':
          endDate.setMonth(endDate.getMonth() + 1);
          break;
        case 'quarterly':
          endDate.setMonth(endDate.getMonth() + 3);
          break;
        case 'biannual':
          endDate.setMonth(endDate.getMonth() + 6);
          break;
        case 'annual':
          endDate.setFullYear(endDate.getFullYear() + 1);
          break;
      }

      // Calculate scheduling limit based on tier
      const schedulingLimits: Record<string, number> = {
        free: 10,
        byok: 50,
        starter: 50,
        pro: 999999,
        business: 999999,
      };

      const schedulingLimit = schedulingLimits[tier];

      // Calculate credits reset date (next month from start)
      const creditsResetDate = new Date(start);
      creditsResetDate.setMonth(creditsResetDate.getMonth() + 1);

      // Update user subscription
      const updatedUser = await prisma.users.update({
        where: { id: userId },
        data: {
          subscription_tier: tier,
          subscription_status: 'active',
          billing_period: billingPeriod,
          subscription_start_date: start,
          subscription_end_date: endDate,
          credits_remaining: credits || 0,
          credits_total: credits || 0,
          credits_reset_date: creditsResetDate,
          scheduling_limit: schedulingLimit,
          scheduled_posts_count: 0, // Reset on new subscription
          updated_at: new Date(),
        },
        select: {
          id: true,
          email: true,
          name: true,
          subscription_tier: true,
          subscription_status: true,
          billing_period: true,
          subscription_start_date: true,
          subscription_end_date: true,
          credits_remaining: true,
          credits_total: true,
          scheduling_limit: true,
        },
      });

      // Log the admin action
      await logPlatformAdminAction(
        adminUser.id,
        `${action.toUpperCase()}_SUBSCRIPTION`,
        {
          targetUserId: userId,
          targetUserEmail: targetUser.email,
          tier,
          billingPeriod,
          startDate: start.toISOString(),
          endDate: endDate.toISOString(),
          creditsGranted: credits,
          previousTier: targetUser.subscription_tier,
        },
        req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || undefined,
        req.headers.get('user-agent') || undefined
      );

      return NextResponse.json({
        message: `Subscription ${action}ed successfully`,
        user: updatedUser,
      });
    } catch (error) {
      console.error('Subscription management error:', error);
      return NextResponse.json(
        { error: 'Failed to process subscription' },
        { status: 500 }
      );
    }
  });
}

/**
 * PUT /api/platform-admin/subscriptions
 * Manually adjust credits or subscription details
 */
export async function PUT(request: NextRequest) {
  return withPlatformAdmin(request, async (req, adminUser) => {
    try {
      const body = await req.json();
      const { userId, credits, schedulingLimit, extendDays } = body;

      if (!userId) {
        return NextResponse.json(
          { error: 'userId is required' },
          { status: 400 }
        );
      }

      const user = await prisma.users.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          subscription_end_date: true,
          credits_remaining: true,
        },
      });

      if (!user) {
        return NextResponse.json(
          { error: 'User not found' },
          { status: 404 }
        );
      }

      const updateData: any = { updated_at: new Date() };

      // Adjust credits if provided
      if (credits !== undefined) {
        updateData.credits_remaining = credits;
        updateData.credits_total = credits;
      }

      // Adjust scheduling limit if provided
      if (schedulingLimit !== undefined) {
        updateData.scheduling_limit = schedulingLimit;
      }

      // Extend subscription if provided
      if (extendDays && user.subscription_end_date) {
        const newEndDate = new Date(user.subscription_end_date);
        newEndDate.setDate(newEndDate.getDate() + extendDays);
        updateData.subscription_end_date = newEndDate;
      }

      const updatedUser = await prisma.users.update({
        where: { id: userId },
        data: updateData,
        select: {
          id: true,
          email: true,
          subscription_tier: true,
          credits_remaining: true,
          credits_total: true,
          scheduling_limit: true,
          subscription_end_date: true,
        },
      });

      // Log the adjustment
      await logPlatformAdminAction(
        adminUser.id,
        'ADJUST_SUBSCRIPTION',
        {
          targetUserId: userId,
          targetUserEmail: user.email,
          adjustments: {
            credits,
            schedulingLimit,
            extendDays,
          },
        },
        req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || undefined,
        req.headers.get('user-agent') || undefined
      );

      return NextResponse.json({
        message: 'Subscription adjusted successfully',
        user: updatedUser,
      });
    } catch (error) {
      console.error('Subscription adjustment error:', error);
      return NextResponse.json(
        { error: 'Failed to adjust subscription' },
        { status: 500 }
      );
    }
  });
}
