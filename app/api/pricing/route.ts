import { NextResponse } from 'next/server';
import { getCurrentPricing } from '@/lib/dynamic-pricing';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


/**
 * Public endpoint to fetch current pricing
 * Used by landing page, upgrade page, and other public pages
 */
export async function GET() {
  try {
    const pricing = await getCurrentPricing();
    
    return NextResponse.json({
      pricing,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching pricing:', error);
    
    // Return default pricing as fallback
    const { PRICING_PLANS } = await import('@/config/pricing');
    return NextResponse.json({
      pricing: PRICING_PLANS,
      timestamp: new Date().toISOString(),
      fallback: true,
    });
  }
}

