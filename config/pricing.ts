// Centralized single source of truth for HookedIn's finalized 3-plan model.
// Admin overrides in pricing_config only change monthly prices (yearly = monthly * 10).
// Every plan limit is defined here and enforced on the server.

export type SubscriptionTier = 'free' | 'pro' | 'business';
export type BillingPeriod = 'monthly' | 'yearly';

export const TIER_ORDER: readonly SubscriptionTier[] = ['free', 'pro', 'business'] as const;

export interface PlanLimits {
  linkedInAccounts: number;
  scheduledPostsPerMonth: number;
  aiGenerationsPerMonth: number;
  multiAccountScheduling: boolean;
  mediaRetentionMonths: number;
}

export interface PricingPlan {
  id: SubscriptionTier;
  name: string;
  displayName: string;
  monthlyPrice: number;
  yearlyPrice: number;
  description: string;
  popular?: boolean;
  badge?: string;
  limits: PlanLimits;
  features: {
    name: string;
    included: boolean;
    value?: string;
  }[];
  savings: {
    yearly: string;
  };
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    displayName: 'Free',
    monthlyPrice: 0,
    yearlyPrice: 0,
    description: 'Trying it out',
    limits: {
      linkedInAccounts: 1,
      scheduledPostsPerMonth: 10,
      aiGenerationsPerMonth: 15,
      multiAccountScheduling: false,
      mediaRetentionMonths: 1,
    },
    features: [
      { name: 'LinkedIn accounts', included: true, value: '1' },
      { name: 'Scheduled posts per month', included: true, value: '10' },
      { name: 'AI generations per month', included: true, value: '15' },
      { name: 'Multi-account scheduling', included: false, value: 'No' },
      { name: 'Media retention', included: true, value: '1 month' },
      { name: 'MCP access', included: true },
      { name: 'Publish Now', included: true },
      { name: 'Content Calendar', included: true },
      { name: 'Content Ideas', included: true },
      { name: 'Mobile companion app', included: true },
    ],
    savings: {
      yearly: '0%',
    },
  },
  {
    id: 'pro',
    name: 'Pro',
    displayName: 'Pro',
    monthlyPrice: 10,
    yearlyPrice: 100, // 2 months free
    description: 'Creators and freelancers',
    popular: true,
    badge: 'Most popular',
    limits: {
      linkedInAccounts: 5,
      scheduledPostsPerMonth: 300,
      aiGenerationsPerMonth: 150,
      multiAccountScheduling: true,
      mediaRetentionMonths: 6,
    },
    features: [
      { name: 'LinkedIn accounts', included: true, value: '5' },
      { name: 'Scheduled posts per month', included: true, value: '300' },
      { name: 'AI generations per month', included: true, value: '150' },
      { name: 'Multi-account scheduling', included: true, value: 'Yes' },
      { name: 'Media retention', included: true, value: '6 months' },
      { name: 'MCP access', included: true },
      { name: 'Publish Now', included: true },
      { name: 'Content Calendar', included: true },
      { name: 'Content Ideas', included: true },
      { name: 'Mobile companion app', included: true },
    ],
    savings: {
      yearly: '2 months free',
    },
  },
  {
    id: 'business',
    name: 'Business',
    displayName: 'Business',
    monthlyPrice: 20,
    yearlyPrice: 200, // 2 months free
    description: 'Agencies managing many accounts',
    limits: {
      linkedInAccounts: 20,
      scheduledPostsPerMonth: 2000,
      aiGenerationsPerMonth: 500,
      multiAccountScheduling: true,
      mediaRetentionMonths: 12,
    },
    features: [
      { name: 'LinkedIn accounts', included: true, value: '20' },
      { name: 'Scheduled posts per month', included: true, value: '2,000' },
      { name: 'AI generations per month', included: true, value: '500' },
      { name: 'Multi-account scheduling', included: true, value: 'Yes' },
      { name: 'Media retention', included: true, value: '12 months' },
      { name: 'MCP access', included: true },
      { name: 'Publish Now', included: true },
      { name: 'Content Calendar', included: true },
      { name: 'Content Ideas', included: true },
      { name: 'Mobile companion app', included: true },
    ],
    savings: {
      yearly: '2 months free',
    },
  },
];

export const INCLUDED_ON_ALL_PLANS = [
  'MCP access',
  'Publish Now',
  'Content Calendar',
  'Content Ideas',
  'AI generation (within monthly limit)',
  'Mobile companion app',
] as const;

/** Maps current and legacy tier names to the finalized 3-plan model. */
export function normalizePlanTier(value: string | null | undefined): SubscriptionTier {
  if (!value) return 'free';
  const v = value.trim().toLowerCase();
  if (v === 'business' || v === 'team' || v === 'enterprise') return 'business';
  if (v === 'pro' || v === 'starter' || v === 'byok') return 'pro';
  return 'free';
}

export function getPlanById(id: string | null | undefined): PricingPlan {
  const normalized = normalizePlanTier(id);
  return PRICING_PLANS.find((plan) => plan.id === normalized) ?? PRICING_PLANS[0];
}

export function getPlanByName(name: string): PricingPlan | undefined {
  return PRICING_PLANS.find((plan) => plan.name.toLowerCase() === name.toLowerCase());
}

export function getYearlyPriceFromMonthly(monthlyPrice: number): number {
  return monthlyPrice <= 0 ? 0 : monthlyPrice * 10;
}

export function getPlanPrice(planId: string, billingPeriod: BillingPeriod): number {
  const plan = getPlanById(planId);
  return billingPeriod === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
}

export function getBillingPeriodMonths(billingPeriod: BillingPeriod): number {
  return billingPeriod === 'yearly' ? 12 : 1;
}

export function formatBillingPeriod(billingPeriod: BillingPeriod): string {
  return billingPeriod === 'yearly' ? 'Yearly' : 'Monthly';
}

export function getUpgradeTier(currentTier: string): 'pro' | 'business' | null {
  const tier = normalizePlanTier(currentTier);
  if (tier === 'free') return 'pro';
  if (tier === 'pro') return 'business';
  return null;
}

export function canAccessFeature(userTier: string, requiredTier: SubscriptionTier): boolean {
  const userIndex = TIER_ORDER.indexOf(normalizePlanTier(userTier));
  const requiredIndex = TIER_ORDER.indexOf(requiredTier);
  return userIndex >= requiredIndex;
}

export function formatPrice(price: number): string {
  return `$${price}`;
}

export function formatMonthlyLimit(count: number, noun: string): string {
  return `${count.toLocaleString()} ${noun}/mo`;
}
