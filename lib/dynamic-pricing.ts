import { prisma } from './prisma';
import { PRICING_PLANS, type PricingPlan } from '@/config/pricing';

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

    // Merge database pricing with config structure
    return PRICING_PLANS.map(plan => {
      const dbPrice = dbPricing.find(p => p.tier === plan.id);
      if (dbPrice) {
        return {
          ...plan,
          price: dbPrice.price,
          credits: dbPrice.credits,
        };
      }
      return plan;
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

