import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyAdmin } from '@/lib/admin-auth';
import { getPlanById } from '@/config/pricing';
import { getEffectiveTier } from '@/lib/subscription';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const users = await prisma.users.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      niche: true,
      default_tone: true,
      role: true,
      is_active: true,
      last_login_at: true,
      created_at: true,
      subscription_tier: true,
      subscription_status: true,
      subscription_end_date: true,
      subscription_ends_at: true,
      billing_period: true,
      ai_generations_used: true,
      ai_generations_reset_at: true,
      scheduled_posts_count: true,
      scheduled_posts_reset_at: true,
      _count: {
        select: {
          posts: true,
          api_keys: true,
          linkedin_accounts: { where: { is_active: true } },
        },
      },
    },
    orderBy: { created_at: 'desc' },
  });

  const now = new Date();
  const transformedUsers = users.map((user) => {
    const endsAt = user.subscription_ends_at ?? user.subscription_end_date ?? null;
    const effectiveTier = getEffectiveTier(user.subscription_tier, user.subscription_status, endsAt);
    const plan = getPlanById(effectiveTier);
    const aiUsed =
      !user.ai_generations_reset_at || new Date(user.ai_generations_reset_at) <= now
        ? 0
        : Math.max(0, user.ai_generations_used ?? 0);
    const scheduledUsed =
      !user.scheduled_posts_reset_at || new Date(user.scheduled_posts_reset_at) <= now
        ? 0
        : Math.max(0, user.scheduled_posts_count ?? 0);

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      niche: user.niche,
      defaultTone: user.default_tone,
      role: user.role,
      isActive: user.is_active,
      lastLoginAt: user.last_login_at,
      createdAt: user.created_at,
      subscriptionTier: effectiveTier,
      rawSubscriptionTier: user.subscription_tier,
      subscriptionStatus: user.subscription_status,
      billingPeriod: user.billing_period === 'yearly' ? 'yearly' : 'monthly',
      aiGenerationsUsed: aiUsed,
      aiGenerationsLimit: plan.limits.aiGenerationsPerMonth,
      scheduledPostsUsed: scheduledUsed,
      scheduledPostsLimit: plan.limits.scheduledPostsPerMonth,
      activeLinkedInAccounts: user._count.linkedin_accounts,
      linkedInAccountLimit: plan.limits.linkedInAccounts,
      _count: {
        posts: user._count.posts,
        apiKeys: user._count.api_keys,
      },
    };
  });

  return NextResponse.json(transformedUsers);
}
