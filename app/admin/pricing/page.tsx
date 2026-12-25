'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  Panel,
  Badge,
  Loading,
  Notice,
  buttonClass,
  inputClass,
  thClass,
  tdClass,
  trClass,
  cx,
} from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';
import { adminFetch, errorMessage, formatDate } from '@/lib/admin-client';
import type { PlanLimits } from '@/config/pricing';

interface PricingRow {
  tier: 'free' | 'pro' | 'business';
  name: string;
  price: number;
  monthlyPrice: number;
  yearlyPrice: number;
  defaultPrice: number;
  limits: PlanLimits;
  isDefault: boolean;
  updatedAt: string | null;
}

export default function PricingManagementPage() {
  const { toast, confirm } = useFeedback();
  const [saved, setSaved] = useState<PricingRow[]>([]);
  const [draft, setDraft] = useState<PricingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch('/api/admin/pricing');
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not load pricing.'));
      const data = await res.json();
      setSaved(data.pricing ?? []);
      setDraft(data.pricing ?? []);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load pricing.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = useMemo(() => draft.some((d, i) => d.price !== saved[i]?.price), [draft, saved]);
  const invalid = draft.some((d) => d.price < 0);
  const hasOverrides = saved.some((s) => !s.isDefault);

  const updatePrice = (tier: PricingRow['tier'], raw: string) => {
    const value = raw === '' ? 0 : Number(raw);
    if (Number.isNaN(value) || value < 0) return;
    setDraft((rows) =>
      rows.map((r) =>
        r.tier === tier
          ? { ...r, price: value, monthlyPrice: value, yearlyPrice: tier === 'free' ? 0 : value * 10 }
          : r
      )
    );
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pricing: draft
            .filter((r, i) => r.price !== saved[i]?.price)
            .map((r) => ({
              tier: r.tier,
              price: r.tier === 'free' ? 0 : r.price,
            })),
        }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not save pricing.'));
      toast('Pricing saved. New signups and renewals use these prices.');
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save pricing.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    const ok = await confirm({
      title: 'Reset all plans to default pricing?',
      description: 'Every custom price override is removed. New signups and renewals use $0 / $10 / $20.',
      confirmLabel: 'Reset pricing',
    });
    if (!ok) return;
    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/pricing', { method: 'DELETE' });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not reset pricing.'));
      toast('Pricing reset to defaults');
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not reset pricing.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Pricing"
        description="Override monthly prices for Pro and Business. Yearly pricing is always 10× monthly (2 months free). Plan limits are enforced in code."
        actions={
          <>
            <button onClick={reset} disabled={saving || !hasOverrides} className={buttonClass('secondary')}>
              Reset to defaults
            </button>
            <button onClick={save} disabled={saving || !dirty || invalid} className={buttonClass('primary')}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </>
        }
      />

      {loading ? (
        <Loading label="Loading pricing…" />
      ) : loadError ? (
        <Notice tone="error">
          {loadError}{' '}
          <button onClick={load} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </Notice>
      ) : (
        <>
          <div className="mb-4">
            <Notice tone="warning">
              Price overrides apply to new signups and renewals. Existing subscribers keep their current end date and pay the new price when they renew.
            </Notice>
          </div>

          {dirty && (
            <p className="mb-3 text-sm text-amber-700 dark:text-amber-400" role="status">
              You have unsaved changes.
            </p>
          )}

          <Panel padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead>
                  <tr>
                    <th className={thClass}>Plan</th>
                    <th className={thClass}>Monthly (USD)</th>
                    <th className={thClass}>Yearly (2 mo free)</th>
                    <th className={thClass}>Accounts</th>
                    <th className={thClass}>Scheduled / mo</th>
                    <th className={thClass}>AI gens / mo</th>
                    <th className={thClass}>Retention</th>
                    <th className={thClass}>Source</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.map((row, i) => {
                    const changed = row.price !== saved[i]?.price;
                    return (
                      <tr key={row.tier} className={trClass}>
                        <td className={tdClass}>
                          <span className="font-medium text-slate-900 dark:text-white">{row.name}</span>
                          {changed && <span className="ml-2 text-xs text-amber-700 dark:text-amber-400">Edited</span>}
                        </td>
                        <td className={tdClass}>
                          <div className="relative w-28">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              aria-label={`${row.name} monthly price`}
                              value={row.price}
                              onChange={(e) => updatePrice(row.tier, e.target.value)}
                              disabled={row.tier === 'free'}
                              min={0}
                              step={1}
                              className={cx(inputClass, 'pl-7 tabular-nums')}
                            />
                          </div>
                        </td>
                        <td className={cx(tdClass, 'tabular-nums text-slate-700 dark:text-slate-300')}>
                          {row.tier === 'free' ? '$0' : `$${row.yearlyPrice}`}
                        </td>
                        <td className={cx(tdClass, 'tabular-nums text-slate-600 dark:text-slate-300')}>
                          {row.limits.linkedInAccounts}
                        </td>
                        <td className={cx(tdClass, 'tabular-nums text-slate-600 dark:text-slate-300')}>
                          {row.limits.scheduledPostsPerMonth.toLocaleString()}
                        </td>
                        <td className={cx(tdClass, 'tabular-nums text-slate-600 dark:text-slate-300')}>
                          {row.limits.aiGenerationsPerMonth.toLocaleString()}
                        </td>
                        <td className={cx(tdClass, 'tabular-nums text-slate-600 dark:text-slate-300')}>
                          {row.limits.mediaRetentionMonths} mo
                        </td>
                        <td className={tdClass}>
                          {row.isDefault ? (
                            <Badge>Default</Badge>
                          ) : (
                            <span className="text-xs text-slate-500" title={`Default: $${row.defaultPrice}`}>
                              Custom · {formatDate(row.updatedAt)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Free plan is fixed at $0. Limits (LinkedIn accounts, scheduled posts, AI generations, multi-account scheduling, media retention) are single-sourced from config/pricing.ts.
          </p>
        </>
      )}
    </>
  );
}
