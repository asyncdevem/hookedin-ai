'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { PricingPlan } from '@/config/pricing';
import { BILLING_PERIODS, PERIOD_LABELS, PERIOD_MONTHS, type BillingPeriodId } from '@/lib/billing';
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

/** Billing is flat per month: a longer period is the monthly price times the months. */
function totalFor(plan: PricingPlan, period: BillingPeriod): number {
  return (plan.monthlyPrice || 0) * PERIOD_MONTHS[period];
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
  const months = PERIOD_MONTHS[period];

  return (
    <div className="w-full">
      <div className="flex flex-col items-center gap-2 mb-8">
        <div role="radiogroup" aria-label="Billing period" className="inline-flex max-w-full overflow-x-auto rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
          {BILLING_PERIODS.map((p) => (
            <button
              key={p}
              role="radio"
              aria-checked={period === p}
              onClick={() => setPeriod(p)}
              className={cx(
                'h-9 px-4 rounded-full text-sm font-medium whitespace-nowrap transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2]',
                period === p ? 'bg-[#0a66c2] text-white' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">Same monthly price on every period. Credits arrive each month.</p>
      </div>

      <div
        className={cx(
          'grid gap-4',
          plans.length >= 5 ? 'md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5' : plans.length === 4 ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3'
        )}
      >
        {plans.map((plan) => {
          const featured = !!plan.popular;
          const isCurrent = showCurrentPlan && currentTier === plan.id;
          const total = totalFor(plan, period);
          const href = ctaHref
            ? plan.id === 'free'
              ? ctaHref
              : `${ctaHref}${ctaHref.includes('?') ? '&' : '?'}plan=${plan.id}&period=${period}`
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
                featured ? 'border-2 border-[#0a66c2]' : 'border border-slate-200 dark:border-slate-800'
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
                <span className="text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">${plan.monthlyPrice}</span>
                <span className="text-sm text-slate-500 dark:text-slate-400">{plan.id === 'free' ? ' forever' : ' / month'}</span>
                <div className="mt-0.5 h-4 text-xs text-slate-500 dark:text-slate-400">
                  {months > 1 && plan.id !== 'free' && `$${total} billed every ${months} months`}
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-sm">
                <div className="font-medium text-slate-900 dark:text-white">
                  {plan.monthlyCredits === 'unlimited'
                    ? 'Unlimited posts with your own API key'
                    : plan.id === 'free'
                    ? `${plan.monthlyCredits} one-time credits`
                    : `${plan.monthlyCredits} credits a month`}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  {plan.limits.scheduling === 'unlimited' ? 'Unlimited scheduling' : `${plan.limits.scheduling} scheduled posts a month`}
                </div>
              </div>

              <ul className="mt-4 space-y-2 flex-1">
                {plan.features
                  .filter((f) => f.included)
                  .slice(0, 5)
                  .map((f) => (
                    <li key={f.name} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                      <Check className="w-4 h-4 mt-0.5 shrink-0 text-[#0a66c2]" aria-hidden />
                      <span>{f.value ? `${f.name}: ${f.value}` : f.name}</span>
                    </li>
                  ))}
              </ul>

              <div className="mt-6">
                {onSelectPlan ? (
                  <button onClick={() => onSelectPlan(plan.id, period)} disabled={isCurrent} className={ctaClass}>
                    {isCurrent ? 'Current plan' : ctaText}
                  </button>
                ) : (
                  <Link href={href} className={ctaClass}>
                    {ctaText}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
