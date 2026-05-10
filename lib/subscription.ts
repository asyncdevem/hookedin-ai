// Subscription helper functions for freemium model

export type SubscriptionTier = 'free' | 'pro' | 'enterprise';
export type SubscriptionStatus = 'active' | 'inactive' | 'trial' | 'cancelled';

export interface SubscriptionInfo {
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  endsAt: Date | null;
  isPaid: boolean;
  canAccessGenerate: boolean;
  canSaveDrafts: boolean;
  canSchedulePosts: boolean;
}

/**
 * Check if a user has an active paid subscription
 */
export function isPaidUser(
  tier: string,
  status: string,
  endsAt: Date | null
): boolean {
  // Free tier is never paid
  if (tier === 'free') return false;
  
  // Check if subscription is active
  if (status !== 'active' && status !== 'trial') return false;
  
  // Check if subscription hasn't expired
  if (endsAt && new Date(endsAt) < new Date()) return false;
  
  return true;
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
  
  return {
    tier: tier as SubscriptionTier,
    status: status as SubscriptionStatus,
    endsAt,
    isPaid: paid,
    canAccessGenerate: paid,
    canSaveDrafts: paid,
    canSchedulePosts: paid,
  };
}

/**
 * Get user-friendly subscription tier name
 */
export function getSubscriptionTierName(tier: string): string {
  switch (tier) {
    case 'free':
      return 'Free';
    case 'pro':
      return 'Pro';
    case 'enterprise':
      return 'Enterprise';
    default:
      return 'Free';
  }
}

/**
 * Check if user can access a feature
 */
export function canAccessFeature(
  feature: 'format' | 'generate' | 'schedule' | 'saveDrafts',
  tier: string,
  status: string,
  endsAt: Date | null
): boolean {
  const paid = isPaidUser(tier, status, endsAt);
  
  switch (feature) {
    case 'format':
      return true; // Format is free for everyone
    case 'generate':
      return paid;
    case 'schedule':
      return paid;
    case 'saveDrafts':
      return paid;
    default:
      return false;
  }
}
