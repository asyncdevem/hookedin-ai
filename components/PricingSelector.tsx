'use client';

import { useState } from 'react';
import { Check, Zap, Crown, Rocket, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { PricingPlan } from '@/config/pricing';

export type BillingPeriod = 'monthly' | 'quarterly' | 'biannual' | 'annual';

interface PricingSelectorProps {
  plans: PricingPlan[];
  currentTier?: string;
  onSelectPlan?: (planId: string, billingPeriod: BillingPeriod) => void;
  showCurrentPlan?: boolean;
  ctaText?: string;
  ctaHref?: string;
}

export default function PricingSelector({
  plans,
  currentTier = 'free',
  onSelectPlan,
  showCurrentPlan = false,
  ctaText = 'Get Started',
  ctaHref,
}: PricingSelectorProps) {
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');

  const getPriceForPeriod = (plan: PricingPlan, period: BillingPeriod): number => {
    switch (period) {
      case 'monthly':
        return plan.monthlyPrice || 0;
      case 'quarterly':
        return plan.quarterlyPrice || (plan.monthlyPrice || 0) * 3;
      case 'biannual':
        return plan.biannualPrice || (plan.monthlyPrice || 0) * 6;
      case 'annual':
        return plan.annualPrice || (plan.monthlyPrice || 0) * 12;
      default:
        return plan.monthlyPrice || 0;
    }
  };

  const getMonthlyEquivalent = (plan: PricingPlan, period: BillingPeriod): number => {
    const totalPrice = getPriceForPeriod(plan, period);
    switch (period) {
      case 'monthly':
        return totalPrice;
      case 'quarterly':
        return totalPrice / 3;
      case 'biannual':
        return totalPrice / 6;
      case 'annual':
        return totalPrice / 12;
      default:
        return totalPrice;
    }
  };

  const getPeriodLabel = (period: BillingPeriod): string => {
    switch (period) {
      case 'monthly':
        return 'Monthly';
      case 'quarterly':
        return '3 Months';
      case 'biannual':
        return '6 Months';
      case 'annual':
        return 'Annual';
    }
  };

  const getPeriodDuration = (period: BillingPeriod): number => {
    switch (period) {
      case 'monthly':
        return 1;
      case 'quarterly':
        return 3;
      case 'biannual':
        return 6;
      case 'annual':
        return 12;
    }
  };

  const getPlanIcon = (planId: string) => {
    switch (planId) {
      case 'byok':
        return <Sparkles className="w-6 h-6" />;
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

  const isCurrentPlan = (planId: string) => {
    return currentTier === planId;
  };

  return (
    <div className="w-full">
      {/* Billing Period Toggle */}
      <div className="flex justify-center mb-8">
        <div className="inline-flex bg-white dark:bg-[#252540] rounded-xl p-1.5 shadow-lg border border-zinc-200 dark:border-zinc-700">
          {(['monthly', 'quarterly', 'biannual', 'annual'] as BillingPeriod[]).map((period) => (
            <button
              key={period}
              onClick={() => setBillingPeriod(period)}
              className={`px-4 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                billingPeriod === period
                  ? 'bg-[#22AEAF] text-white shadow-md'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {getPeriodLabel(period)}
              {period !== 'monthly' && (
                <div className="text-[10px] font-normal mt-0.5 opacity-90">
                  Save {Math.round((1 - getMonthlyEquivalent(plans[1] || plans[0], period) / (plans[1]?.monthlyPrice || plans[0]?.monthlyPrice || 1)) * 100)}%
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Pricing Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        {plans.map((plan) => {
          const isPro = plan.id === 'pro';
          const isCurrent = isCurrentPlan(plan.id);
          const totalPrice = getPriceForPeriod(plan, billingPeriod);
          const monthlyEquivalent = getMonthlyEquivalent(plan, billingPeriod);
          const duration = getPeriodDuration(billingPeriod);

          return (
            <div
              key={plan.id}
              className={`relative rounded-2xl shadow-xl transition-all ${
                isPro
                  ? 'bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] transform scale-105 border-2 border-[#22AEAF]'
                  : 'bg-white dark:bg-[#252540] border border-zinc-200 dark:border-zinc-700'
              } ${isCurrent && showCurrentPlan ? 'ring-4 ring-green-500' : ''}`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 z-10">
                  <span className="bg-[#22AEAF] text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg">
                    MOST POPULAR
                  </span>
                </div>
              )}

              {isCurrent && showCurrentPlan && (
                <div className="absolute -top-3 right-4 z-10">
                  <span className="bg-green-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg">
                    CURRENT
                  </span>
                </div>
              )}

              <div className="p-6">
                {/* Icon */}
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${
                    isPro ? 'bg-white/20' : 'bg-gradient-to-br from-blue-500 to-blue-600'
                  }`}
                >
                  <div className="text-white">{getPlanIcon(plan.id)}</div>
                </div>

                {/* Plan Name */}
                <h3
                  className={`text-xl font-bold mb-1 ${
                    isPro ? 'text-white' : 'text-[#2B2B6F] dark:text-white'
                  }`}
                >
                  {plan.displayName || plan.name}
                </h3>

                {/* Price */}
                <div className="mb-4">
                  <div className="flex items-baseline gap-1">
                    <span
                      className={`text-4xl font-bold ${
                        isPro ? 'text-white' : 'text-[#2B2B6F] dark:text-white'
                      }`}
                    >
                      ${totalPrice}
                    </span>
                    {billingPeriod !== 'monthly' && (
                      <span
                        className={`text-sm ${
                          isPro ? 'text-white/80' : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        / {duration} {duration > 1 ? 'months' : 'month'}
                      </span>
                    )}
                  </div>
                  {billingPeriod !== 'monthly' && (
                    <div
                      className={`text-xs mt-1 ${
                        isPro ? 'text-white/70' : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      ${monthlyEquivalent.toFixed(2)}/month
                    </div>
                  )}
                </div>

                {/* Credits & Scheduling */}
                <div
                  className={`mb-6 pb-6 border-b ${
                    isPro ? 'border-white/20' : 'border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  <div
                    className={`text-sm font-semibold mb-1 ${
                      isPro ? 'text-white' : 'text-[#22AEAF]'
                    }`}
                  >
                    {plan.monthlyCredits === 'unlimited' ? '∞' : plan.monthlyCredits} credits/month
                  </div>
                  <div
                    className={`text-xs ${
                      isPro ? 'text-white/70' : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {plan.limits.scheduling === 'unlimited' || plan.limits.scheduling === 999999
                      ? 'Unlimited scheduling'
                      : `${plan.limits.scheduling} scheduled posts/month`}
                  </div>
                  <p
                    className={`text-xs mt-2 ${
                      isPro ? 'text-white/80' : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {plan.description}
                  </p>
                </div>

                {/* Features */}
                <ul className="space-y-2.5 mb-6">
                  {plan.features.slice(0, 5).map((feature, idx) =>
                    feature.included ? (
                      <li key={idx} className="flex items-start gap-2 text-xs">
                        <Check
                          className={`w-4 h-4 flex-shrink-0 ${
                            isPro ? 'text-white' : 'text-green-500'
                          }`}
                        />
                        <span
                          className={isPro ? 'text-white/90' : 'text-zinc-700 dark:text-zinc-300'}
                        >
                          {feature.value || feature.name}
                        </span>
                      </li>
                    ) : null
                  )}
                </ul>

                {/* CTA Button */}
                {onSelectPlan ? (
                  <button
                    onClick={() => onSelectPlan(plan.id, billingPeriod)}
                    disabled={isCurrent && showCurrentPlan}
                    className={`w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all ${
                      isCurrent && showCurrentPlan
                        ? 'bg-zinc-200 dark:bg-zinc-700 text-zinc-500 cursor-not-allowed'
                        : isPro
                        ? 'bg-white text-[#2B2B6F] hover:bg-zinc-100'
                        : 'bg-[#22AEAF] text-white hover:bg-[#1d9d9e]'
                    }`}
                  >
                    {isCurrent && showCurrentPlan ? 'Current Plan' : ctaText}
                  </button>
                ) : (
                  <Link
                    href={ctaHref || `/payment/upload?plan=${plan.id}&period=${billingPeriod}`}
                    className={`block w-full py-3 px-4 text-center rounded-xl font-semibold text-sm transition-all ${
                      isPro
                        ? 'bg-white text-[#2B2B6F] hover:bg-zinc-100'
                        : 'bg-[#22AEAF] text-white hover:bg-[#1d9d9e]'
                    }`}
                  >
                    {ctaText}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Note about credits distribution */}
      <div className="mt-8 text-center">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          💡 Credits are distributed monthly, not upfront. {billingPeriod !== 'monthly' && `You'll receive your monthly credits every month for ${getPeriodDuration(billingPeriod)} months.`}
        </p>
      </div>
    </div>
  );
}
