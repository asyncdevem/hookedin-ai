import { prisma } from './prisma';
import { PRICING_PLANS, type PricingPlan } from '@/config/pricing';

export const UNLIMITED_CREDITS_SENTINEL = 999999;

/**
 * Get current pricing (from database if available, otherwise from config)
 */
export async function getCurrentPricing(): Promise<PricingPlan[]> {
  try {
    // Try to get pricing from database
    const dbPricing = await prisma.pricing_config.findMany({
      where: { is_active: true },
    });

    // If no custom pricing, return defaults
    if (dbPricing.length === 0) {
      return PRICING_PLANS;
    }

    // Merge database overrides into the fields the UI reads. Billing periods
    // use flat per-month pricing (no period discounts), so they derive from
    // the monthly price. BYOK "unlimited" credits are stored as 999999.
    return PRICING_PLANS.map(plan => {
      const dbPrice = dbPricing.find(p => p.tier === plan.id);
      if (!dbPrice) return plan;
      const monthlyPrice = plan.id === 'free' ? 0 : dbPrice.price;
      const monthlyCredits: PricingPlan['monthlyCredits'] =
        plan.monthlyCredits === 'unlimited' || dbPrice.credits >= UNLIMITED_CREDITS_SENTINEL
          ? 'unlimited'
          : dbPrice.credits;
      return {
        ...plan,
        monthlyPrice,
        quarterlyPrice: monthlyPrice * 3,
        biannualPrice: monthlyPrice * 6,
        annualPrice: monthlyPrice * 12,
        monthlyCredits,
      };
    });
  } catch (error) {
    console.error('Error fetching dynamic pricing:', error);
    // Fallback to default pricing
    return PRICING_PLANS;
  }
}

/**
 * Get pricing for a specific tier
 */
export async function getPricingForTier(tier: string): Promise<PricingPlan | undefined> {
  const pricing = await getCurrentPricing();
  return pricing.find(p => p.id === tier);
}

/**
 * Check if custom pricing is active
 */
export async function hasCustomPricing(): Promise<boolean> {
  try {
    const count = await prisma.pricing_config.count({
      where: { is_active: true },
    });
    return count > 0;
  } catch (error) {
    return false;
  }
}

