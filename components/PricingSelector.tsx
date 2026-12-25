'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { INCLUDED_ON_ALL_PLANS, type PricingPlan } from '@/config/pricing';
import { BILLING_PERIODS, PERIOD_LABELS, type BillingPeriodId } from '@/lib/billing';
import { cx } from '@/components/ui/primitives';

export type BillingPeriod = BillingPeriodId;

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
  ctaText = 'Get started',
  ctaHref,
}: PricingSelectorProps) {
  const [period, setPeriod] = useState<BillingPeriod>('monthly');

  return (
    <div className="w-full">
      <div className="flex flex-col items-center gap-2 mb-8">
        <div
          role="radiogroup"
          aria-label="Billing period"
          className="inline-flex max-w-full overflow-x-auto rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1"
        >
          {BILLING_PERIODS.map((p) => (
            <button
              key={p}
              role="radio"
              aria-checked={period === p}
              onClick={() => setPeriod(p)}
              className={cx(
                'h-9 px-4 rounded-full text-sm font-medium whitespace-nowrap transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2]',
                period === p
                  ? 'bg-[#0a66c2] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              {PERIOD_LABELS[p]}
              {p === 'yearly' && (
                <span
                  className={cx(
                    'ml-1.5 text-xs',
                    period === p ? 'text-blue-100' : 'text-[#0a66c2] dark:text-blue-400'
                  )}
                >
                  2 months free
                </span>
              )}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Every plan includes MCP access, Publish Now, Content Calendar, Content Ideas, AI generation, and the mobile companion app.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const featured = Boolean(plan.popular);
          const isCurrent = showCurrentPlan && currentTier === plan.id;
          const displayPrice = period === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
          const href = ctaHref
            ? plan.id === 'free'
              ? ctaHref
              : `${ctaHref}${ctaHref.includes('?') ? '&' : '?'}plan=${plan.id}&period=${period}`
            : plan.id === 'free'
              ? '/signup'
              : `/payment/upload?plan=${plan.id}&period=${period}`;

          const ctaClass = cx(
            'block w-full h-10 leading-10 text-center rounded-lg text-sm font-medium transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2] focus-visible:ring-offset-2',
            isCurrent
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
              : featured
                ? 'bg-[#0a66c2] text-white hover:bg-[#004182]'
                : 'border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
          );

          return (
            <div
              key={plan.id}
              className={cx(
                'relative flex flex-col rounded-xl bg-white dark:bg-[#161f30] p-6',
                featured
                  ? 'border-2 border-[#0a66c2]'
                  : 'border border-slate-200 dark:border-slate-800'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">{plan.name}</h3>
                {isCurrent ? (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                    Your plan
                  </span>
                ) : featured ? (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-[#0a66c2] dark:bg-blue-950/50 dark:text-blue-300">
                    Most popular
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{plan.description}</p>

              <div className="mt-5">
                <span className="text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                  ${displayPrice}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  {plan.id === 'free' ? ' forever' : period === 'yearly' ? ' / year' : ' / month'}
                </span>
                <div className="mt-0.5 h-4 text-xs text-slate-500 dark:text-slate-400">
                  {plan.id !== 'free' &&
                    (period === 'yearly'
                      ? `2 months free · $${plan.monthlyPrice}/mo billed monthly`
                      : `Or $${plan.yearlyPrice}/yr (2 months free)`)}
                </div>
              </div>

              <ul className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 flex-1 text-sm">
                <li className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Check className="w-4 h-4 shrink-0 text-[#0a66c2]" aria-hidden />
                  <span>
                    <strong className="font-medium text-slate-900 dark:text-white">
                      {plan.limits.linkedInAccounts}
                    </strong>{' '}
                    LinkedIn {plan.limits.linkedInAccounts === 1 ? 'account' : 'accounts'}
                  </span>
                </li>
                <li className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Check className="w-4 h-4 shrink-0 text-[#0a66c2]" aria-hidden />
                  <span>
                    <strong className="font-medium text-slate-900 dark:text-white">
                      {plan.limits.scheduledPostsPerMonth.toLocaleString()}
                    </strong>{' '}
                    scheduled posts / month
                  </span>
                </li>
                <li className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Check className="w-4 h-4 shrink-0 text-[#0a66c2]" aria-hidden />
                  <span>
                    <strong className="font-medium text-slate-900 dark:text-white">
                      {plan.limits.aiGenerationsPerMonth.toLocaleString()}
                    </strong>{' '}
                    AI generations / month
                  </span>
                </li>
                <li className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  {plan.limits.multiAccountScheduling ? (
                    <Check className="w-4 h-4 shrink-0 text-[#0a66c2]" aria-hidden />
                  ) : (
                    <X className="w-4 h-4 shrink-0 text-slate-400" aria-hidden />
                  )}
                  <span className={plan.limits.multiAccountScheduling ? '' : 'text-slate-400 dark:text-slate-500'}>
                    Multi-account scheduling
                  </span>
                </li>
                <li className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Check className="w-4 h-4 shrink-0 text-[#0a66c2]" aria-hidden />
                  <span>
                    {plan.limits.mediaRetentionMonths}{' '}
                    {plan.limits.mediaRetentionMonths === 1 ? 'month' : 'months'} media retention
                  </span>
                </li>
              </ul>

              <div className="mt-6">
                {onSelectPlan ? (
                  <button
                    onClick={() => onSelectPlan(plan.id, period)}
                    disabled={isCurrent}
                    className={ctaClass}
                  >
                    {isCurrent ? 'Current plan' : ctaText}
                  </button>
                ) : (
                  <Link href={href} className={ctaClass}>
                    {plan.id === 'free' ? 'Start free' : ctaText}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
        {INCLUDED_ON_ALL_PLANS.map((item) => (
          <span key={item} className="inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#0a66c2]" aria-hidden />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
