// Centralized pricing configuration for HookedIn
// Update this file to change pricing across the entire app

export type SubscriptionTier = 'free' | 'starter' | 'pro' | 'business';

export interface PricingPlan {
  id: SubscriptionTier;
  name: string;
  displayName: string;
  price: number;
  billingPeriod: 'month' | 'year';
  credits: number;
  description: string;
  features: {
    name: string;
    included: boolean;
    value?: string;
  }[];
  limits: {
    aiGeneration: number | 'unlimited';
    scheduling: number | 'unlimited';
    drafts: number | 'unlimited';
    creditRollover: number;
  };
  popular?: boolean;
  badge?: string;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    displayName: 'Free Tier',
    price: 0,
    billingPeriod: 'month',
    credits: 10, // One-time trial credits
    description: 'Perfect for trying out HookedIn',
    features: [
      { name: 'Unlimited Format Tool Access', included: true },
      { name: 'AI Post Generation', included: true, value: '10 one-time credits' },
      { name: 'Basic Post Types', included: true },
      { name: 'Draft Management', included: true, value: 'View only' },
      { name: 'Post Scheduling', included: false },
      { name: 'Analytics Dashboard', included: false },
      { name: 'API Access', included: false },
      { name: 'Priority Support', included: false },
    ],
    limits: {
      aiGeneration: 10, // One-time only
      scheduling: 0, // No scheduling
      drafts: 0,
      creditRollover: 0,
    },
  },
  {
    id: 'starter',
    name: 'Starter',
    displayName: 'Starter Plan',
    price: 19,
    billingPeriod: 'month',
    credits: 100,
    description: 'For individual creators and side hustlers',
    features: [
      { name: 'Everything in Free', included: true },
      { name: 'AI Post Generation', included: true, value: '100 credits/month' },
      { name: 'All Post Types & Tones', included: true },
      { name: 'Post Scheduling', included: true, value: 'Up to 10 posts/month' },
      { name: 'Draft Management', included: true, value: 'Unlimited' },
      { name: 'Credit Rollover', included: true, value: 'Up to 50 credits' },
      { name: 'Priority Email Support', included: true },
      { name: 'Analytics Dashboard', included: false },
    ],
    limits: {
      aiGeneration: 100,
      scheduling: 10,
      drafts: 'unlimited',
      creditRollover: 50,
    },
  },
  {
    id: 'pro',
    name: 'Pro',
    displayName: 'Pro Plan',
    price: 49,
    billingPeriod: 'month',
    credits: 300,
    description: 'Most popular for active content creators',
    popular: true,
    badge: 'MOST POPULAR',
    features: [
      { name: 'Everything in Starter', included: true },
      { name: 'AI Post Generation', included: true, value: '300 credits/month' },
      { name: 'Unlimited Post Scheduling', included: true },
      { name: 'Advanced Post Templates', included: true },
      { name: 'Analytics Dashboard', included: true },
      { name: 'API Access', included: true },
      { name: 'Credit Rollover', included: true, value: 'Up to 150 credits' },
      { name: 'Priority AI Processing', included: true, value: 'Faster generation' },
    ],
    limits: {
      aiGeneration: 300,
      scheduling: 'unlimited',
      drafts: 'unlimited',
      creditRollover: 150,
    },
  },
  {
    id: 'business',
    name: 'Business',
    displayName: 'Business Plan',
    price: 99,
    billingPeriod: 'month',
    credits: 750,
    description: 'For agencies and power users',
    features: [
      { name: 'Everything in Pro', included: true },
      { name: 'AI Post Generation', included: true, value: '750 credits/month' },
      { name: 'Unlimited Post Scheduling', included: true },
      { name: 'Bulk Generation', included: true, value: 'Up to 10 posts at once' },
      { name: 'Custom Templates & Brand Voice', included: true },
      { name: 'White-Label Options', included: true },
      { name: 'Dedicated Support', included: true, value: 'Chat + Email' },
      { name: 'Credit Rollover', included: true, value: 'Up to 300 credits' },
      { name: 'Advanced Analytics', included: true },
    ],
    limits: {
      aiGeneration: 750,
      scheduling: 'unlimited',
      drafts: 'unlimited',
      creditRollover: 300,
    },
  },
];

// Credit consumption rates
export const CREDIT_COSTS = {
  basicPost: 1, // Standard length (<300 words)
  longPost: 2, // 300-800 words
  postWithImage: 3, // Future feature
  bulkGeneration: 1, // Per post in bulk
  regenerate: 0.5, // 50% discount on iterations
};

// Helper functions
export function getPlanById(id: SubscriptionTier): PricingPlan | undefined {
  return PRICING_PLANS.find(plan => plan.id === id);
}

export function getPlanByName(name: string): PricingPlan | undefined {
  return PRICING_PLANS.find(plan => 
    plan.name.toLowerCase() === name.toLowerCase()
  );
}

export function canAccessFeature(
  userTier: SubscriptionTier,
  requiredTier: SubscriptionTier
): boolean {
  const tierOrder: SubscriptionTier[] = ['free', 'starter', 'pro', 'business'];
  const userIndex = tierOrder.indexOf(userTier);
  const requiredIndex = tierOrder.indexOf(requiredTier);
  return userIndex >= requiredIndex;
}

export function getUpgradeRecommendation(
  currentTier: SubscriptionTier,
  creditsUsed: number
): SubscriptionTier | null {
  const currentPlan = getPlanById(currentTier);
  if (!currentPlan) return null;

  // If using more than 80% of credits, recommend upgrade
  if (typeof currentPlan.limits.aiGeneration === 'number') {
    const usagePercent = (creditsUsed / currentPlan.limits.aiGeneration) * 100;
    
    if (usagePercent > 80) {
      const tierOrder: SubscriptionTier[] = ['free', 'starter', 'pro', 'business'];
      const currentIndex = tierOrder.indexOf(currentTier);
      if (currentIndex < tierOrder.length - 1) {
        return tierOrder[currentIndex + 1];
      }
    }
  }

  return null;
}

export function formatPrice(price: number): string {
  return `$${price}`;
}

export function formatCredits(credits: number): string {
  return `${credits} credits`;
}

