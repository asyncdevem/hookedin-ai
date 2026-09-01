'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { PricingPlan } from '@/config/pricing';
import PricingSelector, { BillingPeriod } from '@/components/PricingSelector';

export default function UpgradePage() {
  const router = useRouter();
  const [pricing, setPricing] = useState<PricingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTier, setCurrentTier] = useState('free');

  useEffect(() => {
    fetchPricing();
    fetchCurrentSubscription();
  }, []);

  const fetchPricing = async () => {
    try {
      const res = await fetch('/api/pricing');
      const data = await res.json();
      setPricing(data.pricing.filter((p: PricingPlan) => p.id !== 'free'));
    } catch (error) {
      console.error('Error fetching pricing:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCurrentSubscription = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/user/subscription', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      setCurrentTier(data.user?.subscriptionTier || 'free');
    } catch (error) {
      console.error('Error fetching subscription:', error);
    }
  };

  const handleSelectPlan = (planId: string, billingPeriod: BillingPeriod) => {
    // Redirect to payment page with billing period
    router.push(`/payment/upload?plan=${planId}&period=${billingPeriod}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center">
        <div className="loader"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <Link href="/dashboard" className="inline-block mb-6 text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
            ← Back to Dashboard
          </Link>
          <h1 className="text-4xl md:text-5xl font-bold text-[#2B2B6F] dark:text-white mb-4">
            Upgrade Your Plan
          </h1>
          <p className="text-xl text-[#74739E] dark:text-[#9493b8] max-w-2xl mx-auto">
            Choose the perfect plan for your LinkedIn content needs
          </p>
          {currentTier !== 'free' && (
            <div className="mt-4 inline-block px-4 py-2 bg-[#22AEAF]/10 rounded-full">
              <span className="text-sm font-medium text-[#22AEAF]">
                Current Plan: {currentTier.toUpperCase()}
              </span>
            </div>
          )}
        </div>

        {/* Pricing Selector Component */}
        <PricingSelector
          plans={pricing}
          currentTier={currentTier}
          onSelectPlan={handleSelectPlan}
          showCurrentPlan={true}
          ctaText="Upgrade Now"
        />

        {/* FAQ Section */}
        <div className="mt-16 bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
          <h3 className="text-2xl font-bold text-[#2B2B6F] dark:text-white mb-6">
            Frequently Asked Questions
          </h3>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-[#2B2B6F] dark:text-white mb-2">
                How do billing periods work?
              </h4>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                Choose monthly, quarterly (3 months), biannual (6 months), or annual (12 months). Credits are distributed monthly throughout your subscription period.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#2B2B6F] dark:text-white mb-2">
                How do credits work?
              </h4>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                1 credit = 1 post generation. Credits are distributed monthly based on your tier. BYOK tier gets unlimited credits when using your own API key.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#2B2B6F] dark:text-white mb-2">
                What about scheduling?
              </h4>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                Free users get 10 scheduled posts/month. BYOK and Starter get 50/month. Pro and Business get unlimited scheduling.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#2B2B6F] dark:text-white mb-2">
                Can I cancel anytime?
              </h4>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                Yes! You can cancel your subscription at any time. You'll keep access until the end of your current billing period.
              </p>
            </div>
          </div>
        </div>

        {/* Additional Info */}
        <div className="mt-12 text-center">
          <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-4">
            Need help choosing a plan? <Link href="/contact" className="text-[#22AEAF] hover:underline">Contact us</Link>
          </p>
          <div className="flex items-center justify-center gap-6 text-xs text-[#74739E] dark:text-[#9493b8]">
            <span>✓ Cancel anytime</span>
            <span>✓ Secure payment</span>
            <span>✓ Instant activation</span>
          </div>
        </div>
      </div>
    </div>
  );
}
