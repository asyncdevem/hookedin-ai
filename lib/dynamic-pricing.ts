import { prisma } from './prisma';
import {
  PRICING_PLANS,
  getYearlyPriceFromMonthly,
  normalizePlanTier,
  type PricingPlan,
} from '@/config/pricing';

/**
 * Get current pricing with admin price overrides from pricing_config.
 * Limits and plan features always come from config/pricing.ts.
 * Yearly price is always derived as monthlyPrice * 10 (2 months free).
 */
export async function getCurrentPricing(): Promise<PricingPlan[]> {
  try {
    const dbPricing = await prisma.pricing_config.findMany({
      where: {
        is_active: true,
        tier: { in: ['free', 'pro', 'business'] },
      },
    });

    if (dbPricing.length === 0) {
      return PRICING_PLANS;
    }

    return PRICING_PLANS.map((plan) => {
      const dbPrice = dbPricing.find((p) => p.tier === plan.id);
      if (!dbPrice) return plan;
      const monthlyPrice = plan.id === 'free' ? 0 : Math.max(0, Number(dbPrice.price));
      return {
        ...plan,
        monthlyPrice,
        yearlyPrice: getYearlyPriceFromMonthly(monthlyPrice),
      };
    });
  } catch (error) {
    console.error('Error fetching dynamic pricing:', error);
    return PRICING_PLANS;
  }
}

/**
 * Get pricing for a specific tier (normalizing legacy tier names).
 */
export async function getPricingForTier(tier: string): Promise<PricingPlan | undefined> {
  const normalized = normalizePlanTier(tier);
  const pricing = await getCurrentPricing();
  return pricing.find((p) => p.id === normalized);
}

/**
 * Check if custom pricing overrides exist.
 */
export async function hasCustomPricing(): Promise<boolean> {
  try {
    const count = await prisma.pricing_config.count({
      where: {
        is_active: true,
        tier: { in: ['pro', 'business'] },
      },
    });
    return count > 0;
  } catch {
    return false;
  }
}
