import { NextRequest, NextResponse } from 'next/server';
import { verifySignatureAppRouter } from '@upstash/qstash/nextjs';
import { prisma } from '@/lib/prisma';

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
        subscription_end_date: true,
      },
    });

    console.log(`Found ${users.length} active paid users for credit reset`);

    // Fetch pricing config from database
    const pricingConfigs = await prisma.pricing_config.findMany({
      where: {
        tier: {
          in: ['byok', 'starter', 'pro', 'business'],
        },
      },
      select: {
        tier: true,
        monthly_credits: true,
      },
    });

    const tierCreditsMap: Record<string, number> = {};
    pricingConfigs.forEach((config) => {
      tierCreditsMap[config.tier] = config.monthly_credits || 0;
    });

    console.log('Tier credits map:', tierCreditsMap);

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

        // Get monthly credits for this tier
        const monthlyCredits = tierCreditsMap[user.subscription_tier] || 0;

        // BYOK tier gets unlimited (999999) credits
        const creditsToGrant = user.subscription_tier === 'byok' ? 999999 : monthlyCredits;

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

// Allow GET for manual testing (remove in production)
export async function GET(req: NextRequest) {
  // Only allow in development
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Manual trigger not allowed in production' },
      { status: 403 }
    );
  }

  console.log('⚠️ Manual trigger of credit reset (development only)');
  return handler(req);
}
