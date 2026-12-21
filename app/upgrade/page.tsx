'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import { PricingPlan } from '@/config/pricing';
import PricingSelector, { BillingPeriod } from '@/components/PricingSelector';
import { Notice } from '@/components/ui/primitives';

const TIER_LABELS: Record<string, string> = { free: 'Free', byok: 'BYOK', starter: 'Starter', pro: 'Pro', business: 'Business' };

const FAQ = [
  {
    q: 'How do billing periods work?',
    a: 'Pay for 1, 3, 6 or 12 months at once. The monthly price is the same on every period, and credits are added each month rather than all at the start.',
  },
  {
    q: 'What is a credit?',
    a: 'One standard AI post uses 1 credit and a long post uses 2. Formatting is always free. On BYOK you use your own Gemini key, so there are no credits.',
  },
  {
    q: 'How do I pay?',
    a: 'Choose a plan, pay by bank transfer or one of the listed methods, then upload a screenshot of the payment. We activate the plan once it is checked.',
  },
  {
    q: 'What happens when my plan ends?',
    a: 'You keep your drafts and scheduled posts. AI writing and publishing pause until you renew.',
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
      .then((data) => setPricing((data.pricing as PricingPlan[]).filter((p) => p.id !== 'free')))
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));

    fetch('/api/user/subscription', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data?.user?.subscriptionTier && setCurrentTier(data.user.subscriptionTier))
      .catch(() => {});
  }, []);

  const handleSelectPlan = (planId: string, billingPeriod: BillingPeriod) => {
    router.push(`/payment/upload?plan=${planId}&period=${billingPeriod}`);
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Plans</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              You are on the <span className="font-medium text-slate-700 dark:text-slate-200">{TIER_LABELS[currentTier] ?? currentTier}</span> plan.
              {' '}Have a code?{' '}
              <Link href="/redeem" className="text-[#0a66c2] hover:underline">
                Redeem it
              </Link>
            </p>
          </div>

          {loading ? (
            <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-96 rounded-xl bg-white dark:bg-[#161f30] border border-slate-200 dark:border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : loadError ? (
            <Notice tone="error">Could not load plans. Refresh the page to try again.</Notice>
          ) : (
            <PricingSelector plans={pricing} currentTier={currentTier} onSelectPlan={handleSelectPlan} showCurrentPlan ctaText="Choose plan" />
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
