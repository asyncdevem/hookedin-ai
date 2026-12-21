'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import { getPlanById, type SubscriptionTier } from '@/config/pricing';
import { Notice, buttonClass, cx } from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';

interface SubscriptionUser {
  id: string;
  email: string;
  name: string;
  subscription_tier: SubscriptionTier;
  subscription_status: string;
  credits_remaining: number | null;
  credits_total: number | null;
  creditsResetDate?: string | null;
  subscriptionStartDate?: string | null;
  subscription_end_date?: string | null;
}

const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  active: { label: 'Active', tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  trial: { label: 'Trial', tone: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' },
  canceled: { label: 'Cancelled', tone: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  inactive: { label: 'Inactive', tone: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
};

function formatDate(value?: string | null) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

export default function SubscriptionPage() {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const [user, setUser] = useState<SubscriptionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [canceling, setCanceling] = useState(false);

  const load = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch('/api/user/subscription', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setUser(data.user);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async () => {
    if (!user) return;
    const ok = await confirm({
      title: 'Cancel your plan?',
      description: `You keep everything until ${formatDate(user.subscription_end_date ?? user.creditsResetDate)}. After that AI writing, publishing and scheduling pause. Your drafts stay.`,
      confirmLabel: 'Cancel plan',
    });
    if (!ok) return;
    setCanceling(true);
    try {
      const res = await fetch('/api/user/subscription', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not cancel the plan');
      toast(`Plan cancelled. Access continues until ${formatDate(data.accessUntil)}.`);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not cancel the plan', 'error');
    } finally {
      setCanceling(false);
    }
  };

  const plan = user ? getPlanById(user.subscription_tier) : undefined;
  const isFree = user?.subscription_tier === 'free';
  const isByok = user?.subscription_tier === 'byok';
  const status = user ? STATUS_LABEL[user.subscription_status] ?? STATUS_LABEL.inactive : null;
  const remaining = user?.credits_remaining ?? 0;
  const total = user?.credits_total ?? 0;
  const usedPercent = total > 0 ? Math.min(100, Math.round(((total - remaining) / total) * 100)) : 0;

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mb-6">Billing</h1>

          {loading ? (
            <div className="h-64 rounded-xl bg-white dark:bg-[#161f30] border border-slate-200 dark:border-slate-800 animate-pulse" aria-hidden />
          ) : loadError || !user ? (
            <Notice tone="error">
              Could not load your plan.{' '}
              <button onClick={load} className="font-medium underline underline-offset-2">
                Try again
              </button>
            </Notice>
          ) : (
            <div className="space-y-4">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-5">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{plan?.name ?? user.subscription_tier} plan</h2>
                      {status && <span className={cx('px-2 py-0.5 rounded-full text-xs font-medium', status.tone)}>{status.label}</span>}
                    </div>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{plan?.description}</p>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">${plan?.monthlyPrice ?? 0}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">per month</div>
                  </div>
                </div>

                {!isFree && (
                  <dl className="mt-5 grid sm:grid-cols-3 gap-4 text-sm border-t border-slate-100 dark:border-slate-800 pt-4">
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">Started</dt>
                      <dd className="text-slate-900 dark:text-white">{formatDate(user.subscriptionStartDate)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">{user.subscription_status === 'canceled' ? 'Access ends' : 'Paid until'}</dt>
                      <dd className="text-slate-900 dark:text-white">{formatDate(user.subscription_end_date)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">Payment</dt>
                      <dd className="text-slate-900 dark:text-white">Manual, renewed by you</dd>
                    </div>
                  </dl>
                )}
              </section>

              {!isByok && (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Credits</h2>
                    {!isFree && user.creditsResetDate && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">Refills on {formatDate(user.creditsResetDate)}</span>
                    )}
                  </div>
                  <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                    {remaining}
                    <span className="text-base font-normal text-slate-400"> of {total} left</span>
                  </div>
                  {total > 0 && (
                    <div
                      className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
                      role="progressbar"
                      aria-valuenow={usedPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Credits used"
                    >
                      <div className={cx('h-full rounded-full', usedPercent > 80 ? 'bg-red-600' : 'bg-[#0a66c2]')} style={{ width: `${usedPercent}%` }} />
                    </div>
                  )}
                  {isFree && <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Free credits are one-time. Formatting is always free.</p>}
                </section>
              )}

              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {isFree ? 'Upgrade' : user.subscription_status === 'canceled' ? 'Renew' : 'Change or renew'}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Compare plans and pay for the next period.</p>
                </div>
                <div className="flex gap-2">
                  <Link href="/redeem" className={buttonClass('secondary')}>
                    Redeem a code
                  </Link>
                  <Link href="/upgrade" className={buttonClass('primary')}>
                    See plans
                  </Link>
                </div>
              </section>

              {!isFree && user.subscription_status !== 'canceled' && (
                <div className="pt-2">
                  <button onClick={handleCancel} disabled={canceling} className="text-sm text-red-600 dark:text-red-400 hover:underline disabled:opacity-50">
                    {canceling ? 'Cancelling…' : 'Cancel plan'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
