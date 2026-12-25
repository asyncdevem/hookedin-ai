import { NextRequest, NextResponse } from 'next/server';
import { verifySignatureAppRouter } from '@upstash/qstash/nextjs';
import { prisma } from '@/lib/prisma';
import { getNextUtcMonthStart, enforceAccountLimitForUser } from '@/lib/plan-limits';
import { normalizePlanTier } from '@/config/pricing';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

/**
 * QStash Cron Job: Monthly AI Generation Count Reset & Expiry Enforcement
 *
 * Schedule: 0 0 1 * * (1st day of month, 00:00 UTC)
 * URL: https://yourdomain.com/api/cron/reset-credits
 * Method: POST
 *
 * Kept at /api/cron/reset-credits so existing QStash schedules continue to work.
 */
async function handler(_req: NextRequest) {
  try {
    const now = new Date();
    const nextReset = getNextUtcMonthStart(now);

    const users = await prisma.users.findMany({
      where: { is_active: true },
      select: {
        id: true,
        email: true,
        subscription_tier: true,
        subscription_status: true,
        subscription_end_date: true,
        subscription_ends_at: true,
      },
    });

    let resetCount = 0;
    let expiredCount = 0;
    let downgradedAccounts = 0;
    const errors: Array<{ userId: string; error: string }> = [];

    for (const user of users) {
      try {
        const endsAt = user.subscription_ends_at ?? user.subscription_end_date ?? null;
        const normalizedTier = normalizePlanTier(user.subscription_tier);
        const isExpiredPaid =
          normalizedTier !== 'free' &&
          user.subscription_status !== 'expired' &&
          !!endsAt &&
          new Date(endsAt) < now;

        if (isExpiredPaid) {
          await prisma.users.update({
            where: { id: user.id },
            data: {
              subscription_status: 'expired',
              ai_generations_used: 0,
              ai_generations_reset_at: nextReset,
              updated_at: now,
            },
          });
          const enforced = await enforceAccountLimitForUser(user.id, 'expired');
          expiredCount++;
          downgradedAccounts += enforced.deactivatedCount;
          resetCount++;
          continue;
        }

        await prisma.users.update({
          where: { id: user.id },
          data: {
            ai_generations_used: 0,
            ai_generations_reset_at: nextReset,
            updated_at: now,
          },
        });
        resetCount++;
      } catch (error) {
        errors.push({
          userId: user.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Monthly AI generation reset completed',
      summary: {
        timestamp: now.toISOString(),
        nextResetAt: nextReset.toISOString(),
        totalUsers: users.length,
        resetCount,
        expiredCount,
        downgradedAccounts,
        errorCount: errors.length,
        errors: errors.length > 0 ? errors : undefined,
      },
    });
  } catch (error) {
    console.error('Fatal error in monthly AI generation reset cron:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to reset monthly AI generation counts',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export const POST = verifySignatureAppRouter(handler);
