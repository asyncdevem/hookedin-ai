import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { withPlatformAdmin } from '@/lib/platform-admin-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


/**
 * GET /api/platform-admin/dashboard
 * Fetch system-wide dashboard statistics
 */
export async function GET(request: NextRequest) {
  return withPlatformAdmin(request, async (req, user) => {
    try {
      // Fetch all users for calculations
      const [
        totalUsers,
        activePaidUsers,
        freeUsers,
        tierBreakdown,
        totalScheduledPosts,
        recentActivities,
      ] = await Promise.all([
        // Total users
        prisma.users.count({
          where: { is_active: true },
        }),

        // Active paid users
        prisma.users.count({
          where: {
            is_active: true,
            subscription_status: 'active',
            subscription_tier: {
              in: ['byok', 'starter', 'pro', 'business'],
            },
          },
        }),

        // Free tier users
        prisma.users.count({
          where: {
            is_active: true,
            subscription_tier: 'free',
          },
        }),

        // Tier breakdown
        prisma.users.groupBy({
          by: ['subscription_tier'],
          where: { is_active: true },
          _count: true,
        }),

        // Total scheduled posts (pending)
        prisma.scheduled_posts.count({
          where: {
            status: 'pending',
          },
        }),

        // Recent platform admin activities
        prisma.activity_logs.findMany({
          where: {
            action: {
              startsWith: 'PLATFORM_ADMIN:',
            },
          },
          orderBy: {
            created_at: 'desc',
          },
          take: 10,
          include: {
            users: {
              select: {
                email: true,
              },
            },
          },
        }),
      ]);

      // Calculate tier breakdown object
      const tierBreakdownMap: Record<string, number> = {
        free: 0,
        byok: 0,
        starter: 0,
        pro: 0,
        business: 0,
      };

      tierBreakdown.forEach((item) => {
        tierBreakdownMap[item.subscription_tier] = item._count;
      });

      // Calculate MRR (Monthly Recurring Revenue)
      // Fetch pricing config
      const pricingConfigs = await prisma.pricing_config.findMany({
        where: {
          tier: {
            in: ['byok', 'starter', 'pro', 'business'],
          },
        },
        select: {
          tier: true,
          monthly_price: true,
        },
      });

      const tierPriceMap: Record<string, number> = {};
      pricingConfigs.forEach((config) => {
        tierPriceMap[config.tier] = config.monthly_price || 0;
      });

      // Calculate MRR from active paid users
      const activeUsersByTier = await prisma.users.groupBy({
        by: ['subscription_tier'],
        where: {
          is_active: true,
          subscription_status: 'active',
          subscription_tier: {
            in: ['byok', 'starter', 'pro', 'business'],
          },
        },
        _count: true,
      });

      let monthlyRecurringRevenue = 0;
      activeUsersByTier.forEach((item) => {
        const tierPrice = tierPriceMap[item.subscription_tier] || 0;
        monthlyRecurringRevenue += tierPrice * item._count;
      });

      // Calculate total credits distributed this month
      const totalCreditsDistributed = await prisma.users.aggregate({
        where: {
          is_active: true,
          subscription_tier: {
            not: 'free',
          },
        },
        _sum: {
          credits_total: true,
        },
      });

      // Format recent activities
      const formattedActivities = recentActivities.map((activity) => ({
        id: activity.id,
        action: activity.action.replace('PLATFORM_ADMIN: ', ''),
        timestamp: activity.created_at.toISOString(),
        userEmail: activity.users.email,
      }));

      return NextResponse.json({
        totalUsers,
        activePaidUsers,
        freeUsers,
        totalRevenue: monthlyRecurringRevenue * 12, // Annualized
        monthlyRecurringRevenue,
        totalCreditsDistributed: totalCreditsDistributed._sum.credits_total || 0,
        totalScheduledPosts,
        recentActivities: formattedActivities,
        tierBreakdown: tierBreakdownMap,
      });
    } catch (error) {
      console.error('Dashboard stats error:', error);
      return NextResponse.json(
        { error: 'Failed to fetch dashboard statistics' },
        { status: 500 }
      );
    }
  });
}
