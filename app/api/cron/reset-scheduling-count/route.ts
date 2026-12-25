import { NextRequest, NextResponse } from 'next/server';
import { verifySignatureAppRouter } from '@upstash/qstash/nextjs';
import { prisma } from '@/lib/prisma';
import { getNextUtcMonthStart } from '@/lib/plan-limits';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

/**
 * QStash Cron Job: Monthly Scheduling Count Reset
 *
 * Schedule: 5 0 1 * * (1st day of month, 00:05 UTC)
 * URL: https://yourdomain.com/api/cron/reset-scheduling-count
 * Method: POST
 */
async function handler(_req: NextRequest) {
  try {
    const now = new Date();
    const nextReset = getNextUtcMonthStart(now);

    const result = await prisma.users.updateMany({
      where: { is_active: true },
      data: {
        scheduled_posts_count: 0,
        scheduled_posts_reset_at: nextReset,
        updated_at: now,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Monthly scheduling count reset completed',
      summary: {
        timestamp: now.toISOString(),
        nextResetAt: nextReset.toISOString(),
        resetCount: result.count,
      },
    });
  } catch (error) {
    console.error('Fatal error in scheduling count reset cron:', error);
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

export const POST = verifySignatureAppRouter(handler);
