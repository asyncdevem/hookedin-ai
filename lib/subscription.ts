// Subscription helpers for the finalized 3-plan model (free, pro, business).
// Every plan includes MCP access, Publish Now, Content Calendar, Content Ideas,
// AI generation (within monthly limit), scheduling (within monthly limit), and
// the mobile companion app.

import {
  getPlanById,
  normalizePlanTier,
  type SubscriptionTier,
} from '@/config/pricing';

export type { SubscriptionTier };
export type SubscriptionStatus = 'active' | 'inactive' | 'trial' | 'cancelled' | 'canceled' | 'expired';

export interface SubscriptionInfo {
  tier: SubscriptionTier;
  rawTier: string;
  status: SubscriptionStatus;
  endsAt: Date | null;
  isPaid: boolean;
  isExpired: boolean;
  canAccessGenerate: boolean;
  canSaveDrafts: boolean;
  canSchedulePosts: boolean;
  canAccessAnalytics: boolean;
  canAccessAPI: boolean;
  canPublishNow: boolean;
  canAccessMCP: boolean;
}

/**
 * Check if a user currently has an active paid subscription.
 * Cancelled plans keep paid access until their end date.
 * Expired paid plans return false and fall back to Free limits.
 */
export function isPaidUser(
  tier: string | null | undefined,
  status: string | null | undefined,
  endsAt: Date | string | null | undefined
): boolean {
  const normalized = normalizePlanTier(tier);
  if (normalized === 'free') return false;

  const parsedEnd = endsAt ? new Date(endsAt) : null;
  const expired = !!parsedEnd && parsedEnd < new Date();
  const normalizedStatus = (status || '').toLowerCase();

  // A cancelled plan keeps access until the end of the period already paid for.
  if (normalizedStatus === 'canceled' || normalizedStatus === 'cancelled') {
    return !!parsedEnd && !expired;
  }

  if (normalizedStatus !== 'active' && normalizedStatus !== 'trial') return false;
  return !expired;
}

/**
 * Returns the effective tier used for enforcing limits.
 * Any expired or inactive paid subscription automatically falls back to 'free'.
 */
export function getEffectiveTier(
  tier: string | null | undefined,
  status: string | null | undefined,
  endsAt: Date | string | null | undefined
): SubscriptionTier {
  const normalized = normalizePlanTier(tier);
  if (normalized === 'free') return 'free';
  return isPaidUser(normalized, status, endsAt) ? normalized : 'free';
}

export function getSubscriptionInfo(
  tier: string | null | undefined,
  status: string | null | undefined,
  endsAt: Date | string | null | undefined
): SubscriptionInfo {
  const rawTier = (tier || 'free').toLowerCase();
  const normalizedTier = normalizePlanTier(tier);
  const parsedEnd = endsAt ? new Date(endsAt) : null;
  const paid = isPaidUser(normalizedTier, status, parsedEnd);
  const effectiveTier = paid ? normalizedTier : 'free';
  const isExpired = normalizedTier !== 'free' && !paid;

  return {
    tier: effectiveTier,
    rawTier,
    status: (status || 'inactive') as SubscriptionStatus,
    endsAt: parsedEnd,
    isPaid: paid,
    isExpired,
    // Every plan includes AI generation (monthly cap), drafts, scheduling (monthly cap),
    // Publish Now, Content Calendar, Content Ideas, and MCP access.
    canAccessGenerate: true,
    canSaveDrafts: true,
    canSchedulePosts: true,
    canAccessAnalytics: true,
    canAccessAPI: true,
    canPublishNow: true,
    canAccessMCP: true,
  };
}

export function getSubscriptionTierName(tier: string | null | undefined): string {
  return getPlanById(tier).name;
}

export function canAccessFeature(
  feature: 'format' | 'generate' | 'schedule' | 'saveDrafts' | 'analytics' | 'api' | 'publishNow' | 'mcp',
  _tier: string | null | undefined,
  _status: string | null | undefined,
  _endsAt: Date | string | null | undefined
): boolean {
  // All features are included on every plan; quantitative limits are enforced by lib/plan-limits.ts.
  return Boolean(feature);
}

export function getSchedulingLimit(tier: string | null | undefined): number {
  return getPlanById(tier).limits.scheduledPostsPerMonth;
}

export function getAiGenerationLimit(tier: string | null | undefined): number {
  return getPlanById(tier).limits.aiGenerationsPerMonth;
}

export function getLinkedInAccountLimit(tier: string | null | undefined): number {
  return getPlanById(tier).limits.linkedInAccounts;
}

export function getMediaRetentionMonths(tier: string | null | undefined): number {
  return getPlanById(tier).limits.mediaRetentionMonths;
}
