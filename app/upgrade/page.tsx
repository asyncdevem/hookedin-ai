'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Zap, Crown, Rocket, ArrowRight } from 'lucide-react';
import Link from 'next/link';

interface PricingPlan {
  id: string;
  name: string;
  price: number;
  credits: number;
  description: string;
  popular?: boolean;
  features: Array<{
    name: string;
    included: boolean;
    value?: string;
  }>;
}

export default function UpgradePage() {
  const router = useRouter();
  const [pricing, setPricing] = useState<PricingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTier, setCurrentTier] = useState('free');
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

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

  const handleSelectPlan = (planId: string) => {
    setSelectedPlan(planId);
    // Redirect to payment page
    router.push(`/payment/upload?plan=${planId}`);
  };

  const getPlanIcon = (planId: string) => {
    switch (planId) {
      case 'starter':
        return <Zap className="w-6 h-6" />;
      case 'pro':
        return <Crown className="w-6 h-6" />;
      case 'business':
        return <Rocket className="w-6 h-6" />;
      default:
        return <Zap className="w-6 h-6" />;
    }
  };

  const getPlanColor = (planId: string) => {
    switch (planId) {
      case 'starter':
        return 'from-blue-500 to-blue-600';
      case 'pro':
        return 'from-purple-500 to-purple-600';
      case 'business':
        return 'from-green-500 to-green-600';
      default:
        return 'from-gray-500 to-gray-600';
    }
  };

  const isCurrentPlan = (planId: string) => {
    return currentTier === planId;
  };

  const canUpgrade = (planId: string) => {
    const tierOrder = ['free', 'starter', 'pro', 'business'];
    const currentIndex = tierOrder.indexOf(currentTier);
    const planIndex = tierOrder.indexOf(planId);
    return planIndex > currentIndex;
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
          <h1 className="text-4xl md:text-5xl font-bold text-[#2B2B6F] dark:text-white mb-4">
            Upgrade Your Plan
          </h1>
          <p className="text-xl text-[#74739E] dark:text-[#9493b8] max-w-2xl mx-auto">
            Choose the perfect plan for your LinkedIn content needs
          </p>
          {currentTier !== 'free' && (
            <div className="mt-4 inline-block px-4 py-2 bg-[#22AEAF]/10 rounded-full">
              <span className="text-sm font-medium text-[#22AEAF]">
                Current Plan: {currentTier.charAt(0).toUpperCase() + currentTier.slice(1)}
              </span>
            </div>
          )}
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-3 gap-8 mb-12">
          {pricing.map((plan) => {
            const isPro = plan.id === 'pro';
            const isCurrent = isCurrentPlan(plan.id);
            const canUpgradeToPlan = canUpgrade(plan.id);

            return (
              <div
                key={plan.id}
                className={`relative rounded-2xl shadow-xl transition-all ${
                  isPro
                    ? 'bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] transform scale-105'
                    : 'bg-white dark:bg-[#252540]'
                } ${isCurrent ? 'ring-4 ring-[#22AEAF]' : ''}`}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                    <span className="bg-[#22AEAF] text-white px-4 py-1 rounded-full text-sm font-bold shadow-lg">
                      MOST POPULAR
                    </span>
                  </div>
                )}

                {isCurrent && (
                  <div className="absolute -top-4 right-4">
                    <span className="bg-green-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg">
                      CURRENT PLAN
                    </span>
                  </div>
                )}

                <div className="p-8">
                  {/* Icon */}
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center mb-6 ${
                    isPro ? 'bg-white/20' : `bg-gradient-to-br ${getPlanColor(plan.id)}`
                  }`}>
                    <div className={isPro ? 'text-white' : 'text-white'}>
                      {getPlanIcon(plan.id)}
                    </div>
                  </div>

                  {/* Plan Name */}
                  <h3 className={`text-2xl font-bold mb-2 ${
                    isPro ? 'text-white' : 'text-[#2B2B6F] dark:text-white'
                  }`}>
                    {plan.name}
                  </h3>

                  {/* Price */}
                  <div className="mb-4">
                    <span className={`text-5xl font-bold ${
                      isPro ? 'text-white' : 'text-[#2B2B6F] dark:text-white'
                    }`}>
                      ${plan.price}
                    </span>
                    <span className={`text-lg ${
                      isPro ? 'text-white/80' : 'text-[#74739E] dark:text-[#9493b8]'
                    }`}>
                      /month
                    </span>
                  </div>

                  {/* Credits */}
                  <div className={`mb-6 pb-6 border-b ${
                    isPro ? 'border-white/20' : 'border-[#74739E]/10'
                  }`}>
                    <div className={`text-sm font-semibold mb-1 ${
                      isPro ? 'text-white' : 'text-[#22AEAF]'
                    }`}>
                      {plan.credits} credits/month
                    </div>
                    <p className={`text-sm ${
                      isPro ? 'text-white/80' : 'text-[#74739E] dark:text-[#9493b8]'
                    }`}>
                      {plan.description}
                    </p>
                  </div>

                  {/* Features */}
                  <ul className="space-y-3 mb-8">
                    {plan.features.slice(0, 6).map((feature, idx) => (
                      feature.included && (
                        <li key={idx} className="flex items-start gap-3">
                          <Check className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                            isPro ? 'text-white' : 'text-[#22AEAF]'
                          }`} />
                          <span className={`text-sm ${
                            isPro ? 'text-white' : 'text-[#74739E] dark:text-[#9493b8]'
                          }`}>
                            {feature.value || feature.name}
                          </span>
                        </li>
                      )
                    ))}
                  </ul>

                  {/* CTA Button */}
                  {isCurrent ? (
                    <button
                      disabled
                      className={`w-full py-3 rounded-lg font-medium text-sm ${
                        isPro
                          ? 'bg-white/20 text-white cursor-not-allowed'
                          : 'bg-[#74739E]/20 text-[#74739E] dark:text-[#9493b8] cursor-not-allowed'
                      }`}
                    >
                      Current Plan
                    </button>
                  ) : canUpgradeToPlan ? (
                    <button
                      onClick={() => handleSelectPlan(plan.id)}
                      className={`w-full py-3 rounded-lg font-medium text-sm transition-all flex items-center justify-center gap-2 ${
                        isPro
                          ? 'bg-white text-[#2B2B6F] hover:bg-white/90'
                          : 'bg-[#22AEAF] text-white hover:bg-[#1d9899]'
                      }`}
                    >
                      <span>Upgrade to {plan.name}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      disabled
                      className="w-full py-3 rounded-lg font-medium text-sm bg-[#74739E]/20 text-[#74739E] dark:text-[#9493b8] cursor-not-allowed"
                    >
                      Lower Tier
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* FAQ or Additional Info */}
        <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
          <h3 className="text-2xl font-bold text-[#2B2B6F] dark:text-white mb-6">
            Frequently Asked Questions
          </h3>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-[#2B2B6F] dark:text-white mb-2">
                How do credits work?
              </h4>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                1 credit = 1 basic post generation. Long-form posts use 2 credits. The Format feature is always free and doesn't use credits.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#2B2B6F] dark:text-white mb-2">
                Can I cancel anytime?
              </h4>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                Yes! You can cancel your subscription at any time. You'll keep access until the end of your billing period.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#2B2B6F] dark:text-white mb-2">
                Do unused credits roll over?
              </h4>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                Yes! Starter: 50 credits, Pro: 150 credits, Business: 300 credits roll over to the next month.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#2B2B6F] dark:text-white mb-2">
                What payment methods do you accept?
              </h4>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                Currently, we accept bank transfers and PayPal. Upload your payment proof after selecting a plan. Stripe integration coming soon!
              </p>
            </div>
          </div>
        </div>

        {/* Back to Dashboard */}
        <div className="mt-8 text-center">
          <Link
            href="/dashboard"
            className="text-[#22AEAF] hover:underline"
          >
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
