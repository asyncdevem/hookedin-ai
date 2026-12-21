// Subscription helper functions for credits-based model

export type SubscriptionTier = 'free' | 'starter' | 'pro' | 'business';
export type SubscriptionStatus = 'active' | 'inactive' | 'trial' | 'cancelled';

export interface SubscriptionInfo {
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  endsAt: Date | null;
  isPaid: boolean;
  canAccessGenerate: boolean;
  canSaveDrafts: boolean;
  canSchedulePosts: boolean;
  canAccessAnalytics: boolean;
  canAccessAPI: boolean;
}

/**
 * Check if a user has an active paid subscription
 * Includes trial users as they have temporary paid access
 */
export function isPaidUser(
  tier: string,
  status: string,
  endsAt: Date | null
): boolean {
  // Free tier is never paid
  if (tier === 'free') return false;

  const expired = !!endsAt && new Date(endsAt) < new Date();

  // A cancelled plan keeps access until the end of the period already paid for.
  if (status === 'canceled' || status === 'cancelled') {
    return !!endsAt && !expired;
  }

  // Check if subscription is active or on trial
  if (status !== 'active' && status !== 'trial') return false;

  return !expired;
}

/**
 * Get subscription information for a user
 */
export function getSubscriptionInfo(
  tier: string,
  status: string,
  endsAt: Date | null
): SubscriptionInfo {
  const paid = isPaidUser(tier, status, endsAt);
  
  // Free tier gets limited access
  if (tier === 'free') {
    return {
      tier: 'free',
      status: status as SubscriptionStatus,
      endsAt,
      isPaid: false,
      canAccessGenerate: true, // 10 one-time credits
      canSaveDrafts: false, // View only
      canSchedulePosts: false, // No scheduling
      canAccessAnalytics: false,
      canAccessAPI: false,
    };
  }
  
  // Starter tier
  if (tier === 'starter') {
    return {
      tier: 'starter',
      status: status as SubscriptionStatus,
      endsAt,
      isPaid: paid,
      canAccessGenerate: paid,
      canSaveDrafts: paid,
      canSchedulePosts: paid, // Up to 10 posts per month
      canAccessAnalytics: false,
      canAccessAPI: false,
    };
  }
  
  // Pro tier
  if (tier === 'pro') {
    return {
      tier: 'pro',
      status: status as SubscriptionStatus,
      endsAt,
      isPaid: paid,
      canAccessGenerate: paid,
      canSaveDrafts: paid,
      canSchedulePosts: paid, // Unlimited scheduling
      canAccessAnalytics: paid,
      canAccessAPI: paid,
    };
  }
  
  // Business tier
  if (tier === 'business') {
    return {
      tier: 'business',
      status: status as SubscriptionStatus,
      endsAt,
      isPaid: paid,
      canAccessGenerate: paid,
      canSaveDrafts: paid,
      canSchedulePosts: paid, // Unlimited scheduling
      canAccessAnalytics: paid,
      canAccessAPI: paid,
    };
  }
  
  // Default to free
  return {
    tier: 'free',
    status: 'inactive',
    endsAt: null,
    isPaid: false,
    canAccessGenerate: true,
    canSaveDrafts: false,
    canSchedulePosts: false,
    canAccessAnalytics: false,
    canAccessAPI: false,
  };
}

/**
 * Get user-friendly subscription tier name
 */
export function getSubscriptionTierName(tier: string): string {
  switch (tier) {
    case 'free':
      return 'Free';
    case 'starter':
      return 'Starter';
    case 'pro':
      return 'Pro';
    case 'business':
      return 'Business';
    default:
      return 'Free';
  }
}

/**
 * Check if user can access a feature
 */
export function canAccessFeature(
  feature: 'format' | 'generate' | 'schedule' | 'saveDrafts' | 'analytics' | 'api',
  tier: string,
  status: string,
  endsAt: Date | null
): boolean {
  const info = getSubscriptionInfo(tier, status, endsAt);
  
  switch (feature) {
    case 'format':
      return true; // Format is free for everyone
    case 'generate':
      return info.canAccessGenerate;
    case 'schedule':
      return info.canSchedulePosts;
    case 'saveDrafts':
      return info.canSaveDrafts;
    case 'analytics':
      return info.canAccessAnalytics;
    case 'api':
      return info.canAccessAPI;
    default:
      return false;
  }
}

/**
 * Get scheduling limit for a tier
 */
export function getSchedulingLimit(tier: string): number | 'unlimited' {
  switch (tier) {
    case 'free':
      return 0; // No scheduling
    case 'starter':
      return 10; // 10 posts per month
    case 'pro':
    case 'business':
      return 'unlimited';
    default:
      return 0;
  }
}

/**
 * Get credit rollover limit for a tier
 */
export function getCreditRolloverLimit(tier: string): number {
  switch (tier) {
    case 'free':
      return 0;
    case 'starter':
      return 50;
    case 'pro':
      return 150;
    case 'business':
      return 300;
    default:
      return 0;
  }
}

