'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import { type PricingPlan } from '@/config/pricing';
import PricingSelector, { type BillingPeriod } from '@/components/PricingSelector';
import { Notice } from '@/components/ui/primitives';
import { tierLabel } from '@/lib/admin-client';

const FAQ = [
  {
    q: 'How do monthly and yearly billing work?',
    a: 'Yearly billing gives you 2 months free compared to paying monthly ($100/yr for Pro, $200/yr for Business). Monthly generation and scheduling limits reset on the 1st of every calendar month (UTC).',
  },
  {
    q: 'How are AI generations counted?',
    a: 'Every AI generation (web, MCP tools, or mobile) counts as 1 generation regardless of post length or type. Failed generations are refunded automatically. You can also save your own Gemini API key in Settings; generations still count toward your monthly limit.',
  },
  {
    q: 'What is included on every plan?',
    a: 'All three plans include MCP access, Publish Now, Content Calendar, Content Ideas, AI generation (within your monthly limit), and the mobile companion app.',
  },
  {
    q: 'What happens when my plan ends or I downgrade?',
    a: 'Your primary LinkedIn account and oldest connected accounts stay active up to your new limit. Excess accounts are deactivated (never deleted) and their future scheduled posts are paused. Drafts are always kept.',
  },
];

export default function UpgradePage() {
  const router = useRouter();
  const [pricing, setPricing] = useState<PricingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [currentTier, setCurrentTier] = useState('free');

  useEffect(() => {
    fetch('/api/pricing')
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => setPricing(data.pricing as PricingPlan[]))
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));

    fetch('/api/user/subscription', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const tier = data?.usage?.tier || data?.user?.effectiveTier || data?.user?.subscription_tier;
        if (tier) setCurrentTier(tier);
      })
      .catch(() => {});
  }, []);

  const handleSelectPlan = (planId: string, billingPeriod: BillingPeriod) => {
    if (planId === 'free') {
      router.push('/subscription');
      return;
    }
    router.push(`/payment/upload?plan=${planId}&period=${billingPeriod}`);
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Plans</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              You are on the <span className="font-medium text-slate-700 dark:text-slate-200">{tierLabel(currentTier)}</span> plan.
              {' '}Have a code?{' '}
              <Link href="/redeem" className="text-[#0a66c2] hover:underline">
                Redeem it
              </Link>
            </p>
          </div>

          {loading ? (
            <div className="grid md:grid-cols-3 gap-4" aria-hidden>
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-96 rounded-xl bg-white dark:bg-[#161f30] border border-slate-200 dark:border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : loadError ? (
            <Notice tone="error">Could not load plans. Refresh the page to try again.</Notice>
          ) : (
            <PricingSelector
              plans={pricing}
              currentTier={currentTier}
              onSelectPlan={handleSelectPlan}
              showCurrentPlan
              ctaText="Choose plan"
            />
          )}

          <section className="mt-12 grid md:grid-cols-2 gap-x-10 gap-y-6 border-t border-slate-200 dark:border-slate-800 pt-8">
            {FAQ.map((item) => (
              <div key={item.q}>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{item.q}</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{item.a}</p>
              </div>
            ))}
          </section>

          <p className="mt-8 text-sm text-slate-500 dark:text-slate-400">
            Not sure which plan fits?{' '}
            <Link href="/contact" className="text-[#0a66c2] hover:underline">
              Contact us
            </Link>
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}
