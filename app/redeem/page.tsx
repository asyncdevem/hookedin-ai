'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { Notice, Field, buttonClass, inputClass, cx } from '@/components/ui/primitives';

export default function RedeemCouponPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [code, setCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [error, setError] = useState('');
  const [successText, setSuccessText] = useState('');

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      router.push('/login?returnTo=/redeem');
      return;
    }
    setReady(true);
  }, [router]);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setRedeeming(true);
    setError('');
    try {
      const res = await fetch('/api/coupons/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'That code could not be redeemed');

      try {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        localStorage.setItem(
          'user',
          JSON.stringify({ ...user, subscriptionTier: data.subscription?.tier, subscriptionStatus: data.subscription?.status, isPaid: true })
        );
      } catch {
        // Ignore malformed cache
      }
      setSuccessText(data.message || 'Code redeemed. Your plan is active.');
      setCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That code could not be redeemed');
    } finally {
      setRedeeming(false);
    }
  };

  if (!ready) return null;

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-md mx-auto">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Redeem a code</h1>
          <p className="mt-1 mb-6 text-sm text-slate-500 dark:text-slate-400">Codes unlock a paid plan for a set number of months. No payment needed.</p>

          {successText ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-6 text-center">
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600" aria-hidden />
              <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">{successText}</p>
              <Link href="/generate" className={cx(buttonClass('primary'), 'mt-5')}>
                Write a post
              </Link>
            </div>
          ) : (
            <form onSubmit={handleRedeem} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-5 space-y-4">
              {error && (
                <Notice tone="error" onDismiss={() => setError('')}>
                  {error}
                </Notice>
              )}
              <Field label="Code" htmlFor="coupon-code">
                <input
                  id="coupon-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                  placeholder="BETA2026"
                  disabled={redeeming}
                  autoComplete="off"
                  autoFocus
                  className={cx(inputClass, 'h-11 text-center text-base font-mono tracking-wider')}
                />
              </Field>
              <button type="submit" disabled={redeeming || !code.trim()} className={cx(buttonClass('primary'), 'w-full h-11')}>
                {redeeming ? 'Checking…' : 'Redeem'}
              </button>
              <p className="text-center text-sm text-slate-500 dark:text-slate-400">
                No code?{' '}
                <Link href="/upgrade" className="text-[#0a66c2] hover:underline">
                  See plans
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
