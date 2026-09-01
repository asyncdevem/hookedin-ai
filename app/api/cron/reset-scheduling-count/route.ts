import { NextRequest, NextResponse } from 'next/server';
import { verifySignatureAppRouter } from '@upstash/qstash/nextjs';
import { prisma } from '@/lib/prisma';

/**
 * QStash Cron Job: Monthly Scheduling Count Reset
 * 
 * Runs on the 1st of every month at 00:05 UTC (5 minutes after credit reset)
 * Resets scheduled_posts_count to 0 for all users
 * 
 * QStash Configuration:
 * - Schedule: 5 0 1 * * (1st day of month, 00:05 UTC)
 * - URL: https://yourdomain.com/api/cron/reset-scheduling-count
 * - Method: POST
 */

async function handler(req: NextRequest) {
  try {
    console.log('🔄 Starting monthly scheduling count reset...');

    // Get all active users
    const users = await prisma.users.findMany({
      where: {
        is_active: true,
        scheduling_limit: {
          not: null,
        },
      },
      select: {
        id: true,
        email: true,
        scheduled_posts_count: true,
        scheduling_limit: true,
        subscription_tier: true,
      },
    });

    console.log(`Found ${users.length} active users with scheduling limits`);

    const now = new Date();
    let resetCount = 0;
    const errors: Array<{ userId: string; error: string }> = [];

    // Reset scheduled_posts_count for all users
    for (const user of users) {
      try {
        await prisma.users.update({
          where: { id: user.id },
          data: {
            scheduled_posts_count: 0,
            updated_at: now,
          },
        });

        console.log(
          `✅ Reset scheduling count for ${user.email} (${user.subscription_tier}): ${user.scheduled_posts_count} → 0`
        );
        resetCount++;

        // Log activity
        await prisma.activity_logs.create({
          data: {
            id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            user_id: user.id,
            action: 'SCHEDULING_COUNT_RESET_MONTHLY',
            metadata: JSON.stringify({
              tier: user.subscription_tier,
              previousCount: user.scheduled_posts_count,
              schedulingLimit: user.scheduling_limit,
              source: 'qstash_cron',
            }),
          },
        });
      } catch (error) {
        console.error(`❌ Error resetting scheduling count for ${user.email}:`, error);
        errors.push({
          userId: user.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    const summary = {
      timestamp: now.toISOString(),
      totalUsers: users.length,
      resetCount,
      errorCount: errors.length,
      errors: errors.length > 0 ? errors : undefined,
    };

    console.log('✨ Monthly scheduling count reset completed:', summary);

    return NextResponse.json({
      success: true,
      message: 'Monthly scheduling count reset completed',
      summary,
    });
  } catch (error) {
    console.error('❌ Fatal error in scheduling count reset cron:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to reset scheduling counts',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// Wrap handler with QStash signature verification
export const POST = verifySignatureAppRouter(handler);

// Allow GET for manual testing (remove in production)
export async function GET(req: NextRequest) {
  // Only allow in development
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Manual trigger not allowed in production' },
      { status: 403 }
    );
  }

  console.log('⚠️ Manual trigger of scheduling count reset (development only)');
  return handler(req);
}
