import { NextRequest, NextResponse } from 'next/server';
import { verifySignatureAppRouter } from '@upstash/qstash/nextjs';
import { prisma } from '@/lib/prisma';
import { getCurrentPricing, UNLIMITED_CREDITS_SENTINEL } from '@/lib/dynamic-pricing';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


/**
 * QStash Cron Job: Monthly Credit Reset
 * 
 * Runs on the 1st of every month at 00:00 UTC
 * Resets credits for all active subscribers based on their tier
 * 
 * QStash Configuration:
 * - Schedule: 0 0 1 * * (1st day of month, midnight UTC)
 * - URL: https://yourdomain.com/api/cron/reset-credits
 * - Method: POST
 */

async function handler(req: NextRequest) {
  try {
    console.log('🔄 Starting monthly credit reset...');

    // Get all users with active subscriptions
    const users = await prisma.users.findMany({
      where: {
        subscription_status: 'active',
        subscription_tier: {
          in: ['byok', 'starter', 'pro', 'business'],
        },
        is_active: true,
      },
      select: {
        id: true,
        email: true,
        subscription_tier: true,
        credits_reset_date: true,
        credits_total: true,
        credits_remaining: true,
        subscription_end_date: true,
      },
    });

    console.log(`Found ${users.length} active paid users for credit reset`);

    // Same source as the rest of the app: config defaults merged with admin
    // overrides from pricing_config (which stores credits in `credits`).
    const plans = await getCurrentPricing();
    const planMap = new Map(plans.map((plan) => [plan.id as string, plan]));

    const now = new Date();
    let resetCount = 0;
    let skippedCount = 0;
    const errors: Array<{ userId: string; error: string }> = [];

    // Process each user
    for (const user of users) {
      try {
        // Check if subscription has expired
        if (user.subscription_end_date && new Date(user.subscription_end_date) < now) {
          console.log(`⏭️ Skipping ${user.email} - subscription expired`);
          
          // Mark subscription as expired
          await prisma.users.update({
            where: { id: user.id },
            data: {
              subscription_status: 'expired',
              updated_at: now,
            },
          });
          
          skippedCount++;
          continue;
        }

        // Check if it's time to reset credits (credits_reset_date has passed)
        if (user.credits_reset_date && new Date(user.credits_reset_date) > now) {
          console.log(`⏭️ Skipping ${user.email} - not time for reset yet`);
          skippedCount++;
          continue;
        }

        const plan = planMap.get(user.subscription_tier);
        if (!plan) {
          console.log(`⏭️ Skipping ${user.email} - unknown tier ${user.subscription_tier}`);
          skippedCount++;
          continue;
        }

        // BYOK ("unlimited") is stored as the sentinel value. Other tiers get
        // their monthly allowance plus unused credits up to the rollover cap.
        const creditsToGrant = plan.monthlyCredits === 'unlimited'
          ? UNLIMITED_CREDITS_SENTINEL
          : plan.monthlyCredits + Math.min(Math.max(user.credits_remaining ?? 0, 0), plan.limits.creditRollover);

        // Calculate next reset date (1 month from now)
        const nextResetDate = new Date(now);
        nextResetDate.setMonth(nextResetDate.getMonth() + 1);
        nextResetDate.setDate(1); // Always reset on the 1st of the month
        nextResetDate.setHours(0, 0, 0, 0);

        // Update user credits
        await prisma.users.update({
          where: { id: user.id },
          data: {
            credits_remaining: creditsToGrant,
            credits_total: creditsToGrant,
            credits_reset_date: nextResetDate,
            updated_at: now,
          },
        });

        console.log(`✅ Reset credits for ${user.email} (${user.subscription_tier}): ${creditsToGrant} credits`);
        resetCount++;

        // Log activity
        await prisma.activity_logs.create({
          data: {
            id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            user_id: user.id,
            action: 'CREDITS_RESET_MONTHLY',
            metadata: JSON.stringify({
              tier: user.subscription_tier,
              creditsGranted: creditsToGrant,
              nextResetDate: nextResetDate.toISOString(),
              source: 'qstash_cron',
            }),
          },
        });
      } catch (error) {
        console.error(`❌ Error resetting credits for ${user.email}:`, error);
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
      skippedCount,
      errorCount: errors.length,
      errors: errors.length > 0 ? errors : undefined,
    };

    console.log('✨ Monthly credit reset completed:', summary);

    return NextResponse.json({
      success: true,
      message: 'Monthly credit reset completed',
      summary,
    });
  } catch (error) {
    console.error('❌ Fatal error in credit reset cron:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to reset credits',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// Wrap handler with QStash signature verification
export const POST = verifySignatureAppRouter(handler);

// SECURITY: GET method removed - use QStash dashboard for manual testing
// Manual testing in development should be done through POST with valid signature
// or by temporarily enabling GET with CRON_SECRET authentication
