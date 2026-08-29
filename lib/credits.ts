import { prisma } from './prisma';

// Credit costs for different operations
export const CREDIT_COSTS = {
  basicPost: 1,        // Standard length (<300 words)
  longPost: 2,         // 300-800 words
  postWithImage: 3,    // Future feature
  bulkGeneration: 1,   // Per post in bulk
  regenerate: 0.5,     // 50% discount on iterations
};

// Rollover limits by tier
export const ROLLOVER_LIMITS = {
  free: 0,
  starter: 50,
  pro: 150,
  business: 300,
};

// Monthly credit allocation by tier
export const MONTHLY_CREDITS = {
  free: 10,      // One-time only
  starter: 100,
  pro: 300,
  business: 750,
};

export interface CreditCheckResult {
  allowed: boolean;
  creditsNeeded: number;
  creditsRemaining: number;
  error?: string;
}

/**
 * Check if user has enough credits for an operation
 */
export async function checkCredits(
  userId: string,
  operation: keyof typeof CREDIT_COSTS
): Promise<CreditCheckResult> {
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: {
      credits_remaining: true,
      subscription_tier: true,
    },
  });

  if (!user) {
    return {
      allowed: false,
      creditsNeeded: CREDIT_COSTS[operation],
      creditsRemaining: 0,
      error: 'User not found',
    };
  }

  const creditsNeeded = CREDIT_COSTS[operation];
  const creditsRemaining = user.credits_remaining || 0;

  if (creditsRemaining < creditsNeeded) {
    return {
      allowed: false,
      creditsNeeded,
      creditsRemaining,
      error: `Insufficient credits. Need ${creditsNeeded}, have ${creditsRemaining}.`,
    };
  }

  return {
    allowed: true,
    creditsNeeded,
    creditsRemaining,
  };
}

/**
 * Deduct credits from user's account
 */
export async function deductCredits(
  userId: string,
  operation: keyof typeof CREDIT_COSTS,
  metadata?: Record<string, unknown>
): Promise<{ success: boolean; creditsRemaining: number; error?: string }> {
  const creditsNeeded = CREDIT_COSTS[operation];

  try {
    // Use transaction to ensure atomicity
    const result = await prisma.$transaction(async (tx) => {
      // Get current credits
      const user = await tx.users.findUnique({
        where: { id: userId },
        select: { credits_remaining: true },
      });

      if (!user) {
        throw new Error('User not found');
      }

      const currentCredits = user.credits_remaining || 0;

      if (currentCredits < creditsNeeded) {
        throw new Error(`Insufficient credits. Need ${creditsNeeded}, have ${currentCredits}.`);
      }

      // Deduct credits
      const updated = await tx.users.update({
        where: { id: userId },
        data: {
          credits_remaining: currentCredits - creditsNeeded,
        },
        select: { credits_remaining: true },
      });

      // Log credit usage
      await tx.activity_logs.create({
        data: {
          id: generateId(),
          user_id: userId,
          action: 'credit_deducted',
          metadata: JSON.stringify({
            operation,
            creditsDeducted: creditsNeeded,
            creditsRemaining: updated.credits_remaining,
            ...metadata,
          }),
        },
      });

      return updated.credits_remaining || 0;
    });

    return {
      success: true,
      creditsRemaining: result,
    };
  } catch (error) {
    return {
      success: false,
      creditsRemaining: 0,
      error: error instanceof Error ? error.message : 'Failed to deduct credits',
    };
  }
}

/**
 * Add credits to user's account (for admin, refunds, etc.)
 */
export async function addCredits(
  userId: string,
  amount: number,
  reason: string,
  adminId?: string
): Promise<{ success: boolean; creditsRemaining: number; error?: string }> {
  try {
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.users.findUnique({
        where: { id: userId },
        select: { credits_remaining: true },
      });

      if (!user) {
        throw new Error('User not found');
      }

      const currentCredits = user.credits_remaining || 0;

      const updated = await tx.users.update({
        where: { id: userId },
        data: {
          credits_remaining: currentCredits + amount,
        },
        select: { credits_remaining: true },
      });

      // Log credit addition
      await tx.activity_logs.create({
        data: {
          id: generateId(),
          user_id: userId,
          action: 'credit_added',
          metadata: JSON.stringify({
            amount,
            reason,
            adminId,
            creditsRemaining: updated.credits_remaining,
          }),
        },
      });

      return updated.credits_remaining || 0;
    });

    return {
      success: true,
      creditsRemaining: result,
    };
  } catch (error) {
    return {
      success: false,
      creditsRemaining: 0,
      error: error instanceof Error ? error.message : 'Failed to add credits',
    };
  }
}

/**
 * Reset credits for a new billing cycle with rollover
 */
export async function resetMonthlyCredits(userId: string): Promise<{ success: boolean; error?: string }> {
  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.users.findUnique({
        where: { id: userId },
        select: {
          subscription_tier: true,
          credits_remaining: true,
        },
      });

      if (!user) {
        throw new Error('User not found');
      }

      const tier = user.subscription_tier as keyof typeof MONTHLY_CREDITS;
      const monthlyAllocation = MONTHLY_CREDITS[tier] || 0;
      const rolloverLimit = ROLLOVER_LIMITS[tier] || 0;

      // Calculate rollover (unused credits up to limit)
      const currentCredits = user.credits_remaining || 0;
      const rolloverAmount = Math.min(currentCredits, rolloverLimit);

      // New total = monthly allocation + rollover
      const newCredits = monthlyAllocation + rolloverAmount;

      await tx.users.update({
        where: { id: userId },
        data: {
          credits_remaining: newCredits,
          credits_total: monthlyAllocation,
          credits_reset_date: new Date(),
        },
      });

      // Log reset
      await tx.activity_logs.create({
        data: {
          id: generateId(),
          user_id: userId,
          action: 'credits_reset',
          metadata: JSON.stringify({
            monthlyAllocation,
            rolloverAmount,
            newTotal: newCredits,
          }),
        },
      });
    });

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to reset credits',
    };
  }
}

/**
 * Get credit cost for a generation based on length
 */
export function getGenerationCost(length: 'short' | 'medium' | 'long'): number {
  switch (length) {
    case 'long':
      return CREDIT_COSTS.longPost;
    case 'short':
    case 'medium':
    default:
      return CREDIT_COSTS.basicPost;
  }
}

/**
 * Generate unique ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

