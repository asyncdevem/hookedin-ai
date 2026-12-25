import { NextResponse } from 'next/server';
import { prisma } from './prisma';
import {
  getPlanById,
  getUpgradeTier,
  type PricingPlan,
  type SubscriptionTier,
} from '@/config/pricing';
import { getEffectiveTier, isPaidUser } from './subscription';
import { sendEmail, getPlanLimitChangeEmailTemplate } from './email';

export interface PlanLimitPayload {
  error: string;
  code: 'plan_limit';
  limit: number;
  used: number;
  upgradeTo: 'pro' | 'business' | null;
}

export class PlanLimitError extends Error {
  public readonly status = 402;
  public readonly code = 'plan_limit' as const;
  public readonly limit: number;
  public readonly used: number;
  public readonly upgradeTo: 'pro' | 'business' | null;

  constructor(payload: Omit<PlanLimitPayload, 'code'>) {
    super(payload.error);
    this.name = 'PlanLimitError';
    this.limit = payload.limit;
    this.used = payload.used;
    this.upgradeTo = payload.upgradeTo;
  }

  toJSON(): PlanLimitPayload {
    return {
      error: this.message,
      code: 'plan_limit',
      limit: this.limit,
      used: this.used,
      upgradeTo: this.upgradeTo,
    };
  }
}

export function planLimitResponse(payload: Omit<PlanLimitPayload, 'code'>): NextResponse<PlanLimitPayload> {
  return NextResponse.json(
    {
      error: payload.error,
      code: 'plan_limit',
      limit: payload.limit,
      used: payload.used,
      upgradeTo: payload.upgradeTo,
    },
    { status: 402 }
  );
}

/** First instant of the next UTC calendar month (00:00:00.000Z). */
export function getNextUtcMonthStart(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));
}

export interface EffectiveUserPlan {
  userId: string;
  rawTier: string;
  tier: SubscriptionTier;
  plan: PricingPlan;
  status: string;
  endsAt: Date | null;
  isPaid: boolean;
  isExpired: boolean;
}

export async function getEffectivePlanForUser(userId: string): Promise<EffectiveUserPlan | null> {
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: {
      id: true,
      subscription_tier: true,
      subscription_status: true,
      subscription_end_date: true,
      subscription_ends_at: true,
    },
  });

  if (!user) return null;

  const endsAt = user.subscription_ends_at ?? user.subscription_end_date ?? null;
  const paid = isPaidUser(user.subscription_tier, user.subscription_status, endsAt);
  const tier = getEffectiveTier(user.subscription_tier, user.subscription_status, endsAt);
  const plan = getPlanById(tier);
  const isExpired = user.subscription_tier !== 'free' && !paid;

  return {
    userId: user.id,
    rawTier: user.subscription_tier,
    tier,
    plan,
    status: user.subscription_status,
    endsAt,
    isPaid: paid,
    isExpired,
  };
}

export interface QuotaReservationResult {
  allowed: boolean;
  tier: SubscriptionTier;
  limit: number;
  used: number;
  resetAt: Date;
  upgradeTo: 'pro' | 'business' | null;
  error?: string;
}

/**
 * Atomically checks and reserves `count` AI generation slot(s) against the user's
 * UTC monthly allowance. Automatically resets the counter when past resetAt.
 * Applies to ALL generations (web, MCP, mobile, and users using their own Gemini key).
 */
export async function reserveAiGeneration(
  userId: string,
  count: number = 1
): Promise<QuotaReservationResult> {
  const now = new Date();
  const nextReset = getNextUtcMonthStart(now);

  return prisma.$transaction(async (tx) => {
    // Lock the user row to eliminate race conditions under concurrent requests.
    const rows = await tx.$queryRaw<
      Array<{
        subscription_tier: string;
        subscription_status: string;
        subscription_ends_at: Date | null;
        subscription_end_date: Date | null;
        ai_generations_used: number;
        ai_generations_reset_at: Date | null;
      }>
    >`
      SELECT subscription_tier, subscription_status, subscription_ends_at, subscription_end_date,
             ai_generations_used, ai_generations_reset_at
      FROM users
      WHERE id = ${userId}
      FOR UPDATE
    `;

    if (rows.length === 0) {
      throw new Error('User not found');
    }

    const row = rows[0];
    const endsAt = row.subscription_ends_at ?? row.subscription_end_date ?? null;
    const tier = getEffectiveTier(row.subscription_tier, row.subscription_status, endsAt);
    const plan = getPlanById(tier);
    const limit = plan.limits.aiGenerationsPerMonth;
    const upgradeTo = getUpgradeTier(tier);

    const needsReset = !row.ai_generations_reset_at || new Date(row.ai_generations_reset_at) <= now;
    const currentUsed = needsReset ? 0 : Math.max(0, row.ai_generations_used ?? 0);
    const resetAt = needsReset ? nextReset : new Date(row.ai_generations_reset_at!);

    if (currentUsed + count > limit) {
      // Persist reset if window rolled over so reads stay accurate.
      if (needsReset) {
        await tx.users.update({
          where: { id: userId },
          data: { ai_generations_used: 0, ai_generations_reset_at: nextReset },
        });
      }
      return {
        allowed: false,
        tier,
        limit,
        used: currentUsed,
        resetAt,
        upgradeTo,
        error: `You have used ${currentUsed} of ${limit} AI generations this month on the ${plan.name} plan.${upgradeTo ? ` Upgrade to ${getPlanById(upgradeTo).name} for more.` : ''}`,
      };
    }

    const newUsed = currentUsed + count;
    await tx.users.update({
      where: { id: userId },
      data: {
        ai_generations_used: newUsed,
        ai_generations_reset_at: resetAt,
      },
    });

    return {
      allowed: true,
      tier,
      limit,
      used: newUsed,
      resetAt,
      upgradeTo,
    };
  });
}

/**
 * Refunds `count` AI generation slot(s) on failure, never going below 0.
 */
export async function refundAiGeneration(userId: string, count: number = 1): Promise<number> {
  if (count <= 0) return 0;
  const rows = await prisma.$queryRaw<Array<{ ai_generations_used: number }>>`
    UPDATE users
    SET ai_generations_used = GREATEST(0, ai_generations_used - ${count})
    WHERE id = ${userId}
    RETURNING ai_generations_used
  `;
  return rows[0]?.ai_generations_used ?? 0;
}

/**
 * Atomically checks and reserves `count` scheduled post slot(s) against the user's
 * UTC monthly allowance. Automatically resets the counter when past resetAt.
 */
export async function reserveScheduledPostSlot(
  userId: string,
  count: number = 1
): Promise<QuotaReservationResult> {
  const now = new Date();
  const nextReset = getNextUtcMonthStart(now);

  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<
      Array<{
        subscription_tier: string;
        subscription_status: string;
        subscription_ends_at: Date | null;
        subscription_end_date: Date | null;
        scheduled_posts_count: number | null;
        scheduled_posts_reset_at: Date | null;
      }>
    >`
      SELECT subscription_tier, subscription_status, subscription_ends_at, subscription_end_date,
             scheduled_posts_count, scheduled_posts_reset_at
      FROM users
      WHERE id = ${userId}
      FOR UPDATE
    `;

    if (rows.length === 0) {
      throw new Error('User not found');
    }

    const row = rows[0];
    const endsAt = row.subscription_ends_at ?? row.subscription_end_date ?? null;
    const tier = getEffectiveTier(row.subscription_tier, row.subscription_status, endsAt);
    const plan = getPlanById(tier);
    const limit = plan.limits.scheduledPostsPerMonth;
    const upgradeTo = getUpgradeTier(tier);

    const needsReset = !row.scheduled_posts_reset_at || new Date(row.scheduled_posts_reset_at) <= now;
    const currentUsed = needsReset ? 0 : Math.max(0, row.scheduled_posts_count ?? 0);
    const resetAt = needsReset ? nextReset : new Date(row.scheduled_posts_reset_at!);

    if (currentUsed + count > limit) {
      if (needsReset) {
        await tx.users.update({
          where: { id: userId },
          data: { scheduled_posts_count: 0, scheduled_posts_reset_at: nextReset },
        });
      }
      return {
        allowed: false,
        tier,
        limit,
        used: currentUsed,
        resetAt,
        upgradeTo,
        error: `You have used ${currentUsed} of ${limit} scheduled posts this month on the ${plan.name} plan.${upgradeTo ? ` Upgrade to ${getPlanById(upgradeTo).name} for more.` : ''}`,
      };
    }

    const newUsed = currentUsed + count;
    await tx.users.update({
      where: { id: userId },
      data: {
        scheduled_posts_count: newUsed,
        scheduled_posts_reset_at: resetAt,
      },
    });

    return {
      allowed: true,
      tier,
      limit,
      used: newUsed,
      resetAt,
      upgradeTo,
    };
  });
}

/**
 * Refunds `count` scheduled post slot(s) when a pending post is cancelled before
 * its publish time or when QStash scheduling fails. Never drops below 0.
 */
export async function refundScheduledPostSlot(userId: string, count: number = 1): Promise<number> {
  if (count <= 0) return 0;
  const rows = await prisma.$queryRaw<Array<{ scheduled_posts_count: number | null }>>`
    UPDATE users
    SET scheduled_posts_count = GREATEST(0, COALESCE(scheduled_posts_count, 0) - ${count})
    WHERE id = ${userId}
    RETURNING scheduled_posts_count
  `;
  return rows[0]?.scheduled_posts_count ?? 0;
}

/**
 * Checks whether the user is allowed to schedule to `targetAccountId`.
 * Plans without multiAccountScheduling (Free) can only schedule to their
 * single primary active LinkedIn account.
 */
export async function checkMultiAccountScheduling(
  userId: string,
  targetAccountId: string | null | undefined
): Promise<{ allowed: boolean; error?: string; upgradeTo?: 'pro' | 'business' | null; limit?: number; used?: number }> {
  const effective = await getEffectivePlanForUser(userId);
  if (!effective) return { allowed: false, error: 'User not found' };

  if (effective.plan.limits.multiAccountScheduling) {
    return { allowed: true };
  }

  const activeAccounts = await prisma.linkedin_accounts.findMany({
    where: { user_id: userId, is_active: true },
    orderBy: [{ is_primary: 'desc' }, { created_at: 'asc' }],
    select: { id: true, is_primary: true },
  });

  if (activeAccounts.length === 0) {
    return { allowed: true };
  }

  const primary = activeAccounts[0];
  if (targetAccountId && targetAccountId !== primary.id) {
    return {
      allowed: false,
      limit: effective.plan.limits.linkedInAccounts,
      used: activeAccounts.length,
      upgradeTo: getUpgradeTier(effective.tier),
      error: `Multi-account scheduling requires Pro or Business. On the ${effective.plan.name} plan you can schedule to your primary LinkedIn account only.`,
    };
  }

  return { allowed: true };
}

export async function getUsageSummary(userId: string) {
  const now = new Date();
  const nextReset = getNextUtcMonthStart(now);

  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: {
      id: true,
      subscription_tier: true,
      subscription_status: true,
      subscription_end_date: true,
      subscription_ends_at: true,
      billing_period: true,
      ai_generations_used: true,
      ai_generations_reset_at: true,
      scheduled_posts_count: true,
      scheduled_posts_reset_at: true,
    },
  });

  if (!user) return null;

  const endsAt = user.subscription_ends_at ?? user.subscription_end_date ?? null;
  const paid = isPaidUser(user.subscription_tier, user.subscription_status, endsAt);
  const tier = getEffectiveTier(user.subscription_tier, user.subscription_status, endsAt);
  const plan = getPlanById(tier);

  const activeAccounts = await prisma.linkedin_accounts.count({
    where: { user_id: userId, is_active: true },
  });

  const aiUsed =
    !user.ai_generations_reset_at || new Date(user.ai_generations_reset_at) <= now
      ? 0
      : Math.max(0, user.ai_generations_used ?? 0);
  const aiResetAt =
    !user.ai_generations_reset_at || new Date(user.ai_generations_reset_at) <= now
      ? nextReset
      : user.ai_generations_reset_at;

  const scheduledUsed =
    !user.scheduled_posts_reset_at || new Date(user.scheduled_posts_reset_at) <= now
      ? 0
      : Math.max(0, user.scheduled_posts_count ?? 0);
  const scheduledResetAt =
    !user.scheduled_posts_reset_at || new Date(user.scheduled_posts_reset_at) <= now
      ? nextReset
      : user.scheduled_posts_reset_at;

  return {
    tier,
    rawTier: user.subscription_tier,
    planName: plan.name,
    status: user.subscription_status,
    billingPeriod: user.billing_period === 'yearly' ? 'yearly' : 'monthly',
    endsAt,
    isPaid: paid,
    isExpired: user.subscription_tier !== 'free' && !paid,
    upgradeTo: getUpgradeTier(tier),
    aiGenerations: {
      used: aiUsed,
      limit: plan.limits.aiGenerationsPerMonth,
      resetAt: aiResetAt,
    },
    scheduledPosts: {
      used: scheduledUsed,
      limit: plan.limits.scheduledPostsPerMonth,
      resetAt: scheduledResetAt,
    },
    linkedInAccounts: {
      active: activeAccounts,
      limit: plan.limits.linkedInAccounts,
      canAddMore: activeAccounts < plan.limits.linkedInAccounts,
    },
    multiAccountScheduling: plan.limits.multiAccountScheduling,
    mediaRetentionMonths: plan.limits.mediaRetentionMonths,
  };
}

/**
 * Enforces the LinkedIn account limit after a downgrade or plan expiry.
 * Keeps primary + oldest active accounts up to the new plan limit active;
 * deactivates the rest (without deleting), pauses their pending scheduled posts,
 * creates an in-app notification, and sends an email.
 */
export async function enforceAccountLimitForUser(
  userId: string,
  reason: 'downgraded' | 'expired' = 'expired'
): Promise<{ deactivatedCount: number; pausedPostsCount: number }> {
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      subscription_tier: true,
      subscription_status: true,
      subscription_ends_at: true,
      subscription_end_date: true,
    },
  });

  if (!user) return { deactivatedCount: 0, pausedPostsCount: 0 };

  const endsAt = user.subscription_ends_at ?? user.subscription_end_date ?? null;
  const effectiveTier = getEffectiveTier(user.subscription_tier, user.subscription_status, endsAt);
  const plan = getPlanById(effectiveTier);
  const maxAccounts = plan.limits.linkedInAccounts;

  const activeAccounts = await prisma.linkedin_accounts.findMany({
    where: { user_id: userId, is_active: true },
    orderBy: [{ is_primary: 'desc' }, { created_at: 'asc' }],
    select: { id: true, name: true },
  });

  if (activeAccounts.length <= maxAccounts) {
    return { deactivatedCount: 0, pausedPostsCount: 0 };
  }

  const toDeactivate = activeAccounts.slice(maxAccounts);
  const deactivatedIds = toDeactivate.map((a) => a.id);
  const deactivatedNames = toDeactivate.map((a) => a.name);

  const now = new Date();
  const pausedPosts = await prisma.$transaction(async (tx) => {
    await tx.linkedin_accounts.updateMany({
      where: { id: { in: deactivatedIds }, user_id: userId },
      data: { is_active: false, updated_at: now },
    });

    const updated = await tx.scheduled_posts.updateMany({
      where: {
        user_id: userId,
        linkedin_account_id: { in: deactivatedIds },
        status: 'pending',
        scheduled_for: { gt: now },
      },
      data: {
        status: 'paused',
        error_message: `Paused because your plan ${reason} and this LinkedIn account exceeds the ${plan.name} limit of ${maxAccounts}.`,
        updated_at: now,
      },
    });

    await tx.user_notifications.create({
      data: {
        id: crypto.randomUUID(),
        user_id: userId,
        type: 'account_limit_enforced',
        title:
          reason === 'expired'
            ? 'Plan expired — extra LinkedIn accounts paused'
            : 'Plan changed — extra LinkedIn accounts paused',
        message: `Your ${plan.name} plan includes ${maxAccounts} active LinkedIn account${maxAccounts === 1 ? '' : 's'}. We paused ${deactivatedIds.length} extra account${deactivatedIds.length === 1 ? '' : 's'} (${deactivatedNames.join(', ')}) and ${updated.count} upcoming scheduled post${updated.count === 1 ? '' : 's'}. Upgrade anytime to reactivate them.`,
        metadata: JSON.stringify({
          effectiveTier,
          maxAccounts,
          deactivatedIds,
          pausedPostsCount: updated.count,
          reason,
        }),
      },
    });

    await tx.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: userId,
        action: 'plan_account_limit_enforced',
        metadata: JSON.stringify({
          effectiveTier,
          maxAccounts,
          deactivatedCount: deactivatedIds.length,
          pausedPostsCount: updated.count,
          reason,
        }),
      },
    });

    return updated.count;
  });

  const template = getPlanLimitChangeEmailTemplate({
    userName: user.name,
    planName: plan.name,
    maxAccounts,
    deactivatedNames,
    pausedPostsCount: pausedPosts,
    reason,
  });

  await sendEmail({
    to: user.email,
    subject:
      reason === 'expired'
        ? 'Your HookedIn plan expired — accounts paused'
        : 'Your HookedIn plan changed — accounts paused',
    html: template.html,
    text: template.text,
  });

  return { deactivatedCount: deactivatedIds.length, pausedPostsCount: pausedPosts };
}
