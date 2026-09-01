// Centralized pricing configuration for HookedIn
// Update this file to change pricing across the entire app

export type SubscriptionTier = 'free' | 'byok' | 'starter' | 'pro' | 'business';
export type BillingPeriod = 'monthly' | 'quarterly' | 'biannually' | 'annually';

export interface PricingPlan {
  id: SubscriptionTier;
  name: string;
  displayName: string;
  monthlyPrice: number;      // Base monthly price
  quarterlyPrice: number;    // 3-month total price
  biannualPrice: number;     // 6-month total price  
  annualPrice: number;       // 12-month total price
  monthlyCredits: number | 'unlimited';    // Credits per month (unlimited for BYOK)
  description: string;
  requiresApiKey?: boolean;  // For BYOK plans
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
    mediaLibrary: number | 'unlimited';
  };
  addons?: {
    name: string;
    price: number;
    description: string;
  }[];
  popular?: boolean;
  badge?: string;
  savings?: {
    quarterly: string;    // % saved vs monthly
    biannual: string;     // % saved vs monthly
    annual: string;       // % saved vs monthly
  };
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    displayName: 'Free Forever',
    monthlyPrice: 0,
    quarterlyPrice: 0,
    biannualPrice: 0,
    annualPrice: 0,
    monthlyCredits: 10, // One-time only
    description: 'Try AI generation + scheduling',
    features: [
      { name: 'Unlimited Format Tool Access', included: true },
      { name: 'AI Post Generation', included: true, value: '10 one-time credits' },
      { name: 'Smart Post Scheduling', included: true, value: '10 scheduled posts' },
      { name: 'All Post Types', included: true },
      { name: 'Content Ideas Library', included: true },
      { name: 'Media Library', included: false },
      { name: 'Priority Support', included: false },
    ],
    limits: {
      aiGeneration: 10,
      scheduling: 10,
      drafts: 'unlimited',
      creditRollover: 0,
      mediaLibrary: 0,
    },
  },
  {
    id: 'byok',
    name: 'BYOK',
    displayName: 'Bring Your Own Key',
    monthlyPrice: 5,          // Ultra-affordable
    quarterlyPrice: 15,       // $5/mo × 3 = $15
    biannualPrice: 30,        // $5/mo × 6 = $30
    annualPrice: 60,          // $5/mo × 12 = $60
    monthlyCredits: 'unlimited', // No credit limits
    requiresApiKey: true,
    description: 'Unlimited AI + scheduling power',
    features: [
      { name: 'Everything in Free', included: true },
      { name: 'Unlimited AI Generation', included: true, value: 'Use your own API key' },
      { name: 'Smart Post Scheduling', included: true, value: '50 posts/month' },
      { name: 'All Post Types & Tones', included: true },
      { name: 'Content Ideas Library', included: true, value: 'Unlimited' },
      { name: 'Media Library', included: true, value: 'Up to 100 files' },
      { name: 'Calendar View', included: true },
      { name: 'Email Support', included: true },
      { name: 'API Access', included: false },
    ],
    limits: {
      aiGeneration: 'unlimited', // They pay Google directly
      scheduling: 50,
      drafts: 'unlimited',
      creditRollover: 0, // Not applicable
      mediaLibrary: 100,
    },
    savings: {
      quarterly: '0%',
      biannual: '0%',
      annual: '0%',
    },
  },
  {
    id: 'starter',
    name: 'Starter',
    displayName: 'Starter Plan',
    monthlyPrice: 9,          // Base for monthly users
    quarterlyPrice: 27,       // $9 × 3 = $27
    biannualPrice: 54,        // $9 × 6 = $54
    annualPrice: 108,         // $9 × 12 = $108
    monthlyCredits: 150,      // Doubled for monthly users only
    description: 'AI + smart scheduling for consistency',
    features: [
      { name: 'Everything in Free', included: true },
      { name: 'AI Post Generation', included: true, value: '150 credits/month' },
      { name: 'Smart Post Scheduling', included: true, value: '50 posts/month' },
      { name: 'All Post Types & Tones', included: true },
      { name: 'Content Ideas Library', included: true, value: 'Unlimited' },
      { name: 'Media Library', included: true, value: 'Up to 200 files' },
      { name: 'Calendar View', included: true },
      { name: 'Optimal Time Suggestions', included: true },
      { name: 'Credit Rollover', included: true, value: 'Up to 75 credits' },
      { name: 'Email Support', included: true },
      { name: 'API Access', included: false },
    ],
    limits: {
      aiGeneration: 150,
      scheduling: 50,
      drafts: 'unlimited',
      creditRollover: 75,
      mediaLibrary: 200,
    },
    addons: [
      { name: 'Extra 100 Credits', price: 5, description: 'One-time top-up' },
      { name: 'Priority Support', price: 3, description: 'Chat + Email' },
    ],
    savings: {
      quarterly: '0%',
      biannual: '0%',
      annual: '0%',
    },
  },
  {
    id: 'pro',
    name: 'Pro',
    displayName: 'Pro Plan',
    monthlyPrice: 19,         // Base for monthly users
    quarterlyPrice: 57,       // $19 × 3 = $57
    biannualPrice: 114,       // $19 × 6 = $114
    annualPrice: 228,         // $19 × 12 = $228
    monthlyCredits: 300,      // Standard credits (not doubled)
    description: 'Unlimited scheduling + advanced AI',
    popular: true,
    badge: 'BEST VALUE',
    features: [
      { name: 'Everything in Starter', included: true },
      { name: 'AI Post Generation', included: true, value: '300 credits/month' },
      { name: 'Unlimited Post Scheduling', included: true },
      { name: 'Media Library', included: true, value: 'Up to 1,000 files' },
      { name: 'Advanced Post Templates', included: true },
      { name: 'Calendar View with Drag & Drop', included: true },
      { name: 'Optimal Time Suggestions', included: true },
      { name: 'Bulk Scheduling', included: true, value: 'Schedule 5+ posts at once' },
      { name: 'Analytics Dashboard', included: true },
      { name: 'API Access', included: true },
      { name: 'Credit Rollover', included: true, value: 'Up to 150 credits' },
      { name: 'Priority Support', included: true, value: 'Email + Chat' },
    ],
    limits: {
      aiGeneration: 300,
      scheduling: 'unlimited',
      drafts: 'unlimited',
      creditRollover: 150,
      mediaLibrary: 1000,
    },
    addons: [
      { name: 'Extra 200 Credits', price: 8, description: 'One-time top-up' },
      { name: 'White-Label Branding', price: 10, description: 'Remove HookedIn branding' },
    ],
    savings: {
      quarterly: '0%',
      biannual: '0%',
      annual: '0%',
    },
  },
  {
    id: 'business',
    name: 'Business',
    displayName: 'Business Plan',
    monthlyPrice: 39,         // Base for monthly users
    quarterlyPrice: 117,      // $39 × 3 = $117
    biannualPrice: 234,       // $39 × 6 = $234
    annualPrice: 468,         // $39 × 12 = $468
    monthlyCredits: 750,      // Standard credits (not doubled)
    description: 'Enterprise scheduling + team AI',
    features: [
      { name: 'Everything in Pro', included: true },
      { name: 'AI Post Generation', included: true, value: '750 credits/month' },
      { name: 'Unlimited Post Scheduling', included: true },
      { name: 'Multi-Account Scheduling', included: true, value: 'Manage multiple LinkedIn profiles' },
      { name: 'Media Library', included: true, value: 'Unlimited' },
      { name: 'Bulk Scheduling', included: true, value: 'Schedule 15+ posts at once' },
      { name: 'Calendar View with Drag & Drop', included: true },
      { name: 'Optimal Time Suggestions', included: true },
      { name: 'Content Calendar Export', included: true },
      { name: 'Custom Templates & Brand Voice', included: true },
      { name: 'White-Label Options', included: true },
      { name: 'Dedicated Support', included: true, value: 'Priority + Phone' },
      { name: 'Credit Rollover', included: true, value: 'Up to 375 credits' },
      { name: 'Advanced Analytics', included: true },
      { name: 'Team Collaboration', included: true, value: 'Up to 3 users' },
      { name: 'API Access', included: true },
    ],
    limits: {
      aiGeneration: 750,
      scheduling: 'unlimited',
      drafts: 'unlimited',
      creditRollover: 375,
      mediaLibrary: 'unlimited',
    },
    addons: [
      { name: 'Extra 500 Credits', price: 15, description: 'One-time top-up' },
      { name: 'Additional Team Member', price: 10, description: 'Per user/month' },
      { name: 'Custom AI Training', price: 49, description: 'One-time setup' },
    ],
    savings: {
      quarterly: '0%',
      biannual: '0%',
      annual: '0%',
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

export function getPlanPrice(planId: SubscriptionTier, billingPeriod: BillingPeriod): number {
  const plan = getPlanById(planId);
  if (!plan) return 0;
  
  switch (billingPeriod) {
    case 'monthly':
      return plan.monthlyPrice;
    case 'quarterly':
      return plan.quarterlyPrice;
    case 'biannually':
      return plan.biannualPrice;
    case 'annually':
      return plan.annualPrice;
    default:
      return plan.monthlyPrice;
  }
}

export function getTotalCredits(planId: SubscriptionTier, billingPeriod: BillingPeriod): number | 'unlimited' {
  const plan = getPlanById(planId);
  if (!plan) return 0;
  
  const monthlyCredits = plan.monthlyCredits;
  
  // Handle unlimited credits (BYOK plan)
  if (monthlyCredits === 'unlimited') {
    return 'unlimited';
  }
  
  switch (billingPeriod) {
    case 'monthly':
      return monthlyCredits;
    case 'quarterly':
      return monthlyCredits * 3;
    case 'biannually':
      return monthlyCredits * 6;
    case 'annually':
      return monthlyCredits * 12;
    default:
      return monthlyCredits;
  }
}

export function getBillingPeriodMonths(billingPeriod: BillingPeriod): number {
  switch (billingPeriod) {
    case 'monthly':
      return 1;
    case 'quarterly':
      return 3;
    case 'biannually':
      return 6;
    case 'annually':
      return 12;
    default:
      return 1;
  }
}

export function formatBillingPeriod(billingPeriod: BillingPeriod): string {
  switch (billingPeriod) {
    case 'monthly':
      return 'Monthly';
    case 'quarterly':
      return '3 Months';
    case 'biannually':
      return '6 Months';
    case 'annually':
      return 'Yearly';
    default:
      return 'Monthly';
  }
}

export function calculateSavings(planId: SubscriptionTier, billingPeriod: BillingPeriod): number {
  const plan = getPlanById(planId);
  if (!plan || billingPeriod === 'monthly') return 0;
  
  const monthlyTotal = plan.monthlyPrice * getBillingPeriodMonths(billingPeriod);
  const actualPrice = getPlanPrice(planId, billingPeriod);
  
  return Math.round(((monthlyTotal - actualPrice) / monthlyTotal) * 100);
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

