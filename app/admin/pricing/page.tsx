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
} from '@/components/admin/ui';
import { useAdminFeedback } from '@/components/admin/feedback';
import { adminFetch, errorMessage, formatDate } from '@/lib/admin-client';

interface PricingRow {
  tier: string;
  name: string;
  price: number;
  credits: number | null;
  unlimitedCredits: boolean;
  defaultPrice: number;
  defaultCredits: number | null;
  isDefault: boolean;
  updatedAt: string | null;
}

export default function PricingManagementPage() {
  const { toast, confirm } = useAdminFeedback();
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

  const dirty = useMemo(
    () => draft.some((d, i) => d.price !== saved[i]?.price || d.credits !== saved[i]?.credits),
    [draft, saved]
  );
  const invalid = draft.some((d) => d.price < 0 || (d.credits !== null && d.credits < 0));
  const hasOverrides = saved.some((s) => !s.isDefault);

  const update = (tier: string, field: 'price' | 'credits', raw: string) => {
    const value = raw === '' ? 0 : Number(raw);
    if (Number.isNaN(value)) return;
    setDraft((rows) => rows.map((r) => (r.tier === tier ? { ...r, [field]: field === 'credits' ? Math.round(value) : value } : r)));
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // Send only edited plans so untouched plans keep following the defaults.
          pricing: draft.filter((r, i) => r.price !== saved[i]?.price || r.credits !== saved[i]?.credits).map((r) => ({
            tier: r.tier,
            price: r.tier === 'free' ? 0 : r.price,
            ...(r.unlimitedCredits ? { monthlyCredits: 'unlimited' } : { credits: r.credits ?? 0 }),
          })),
        }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not save pricing.'));
      toast('Pricing saved. New signups and renewals use these values.');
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
      description: 'Every custom price and credit amount is removed. New signups and renewals use the defaults.',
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
        description="Monthly price and credits per plan. Quarterly, 6-month and annual prices are the monthly price multiplied by the period."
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
              Changes apply to new signups and renewals. Existing subscriptions keep their price until they renew.
            </Notice>
          </div>

          {dirty && (
            <p className="mb-3 text-sm text-amber-700 dark:text-amber-400" role="status">
              You have unsaved changes.
            </p>
          )}

          <Panel padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px]">
                <thead>
                  <tr>
                    <th className={thClass}>Plan</th>
                    <th className={thClass}>Monthly price (USD)</th>
                    <th className={thClass}>Credits per month</th>
                    <th className={cx(thClass, 'text-right')}>Per credit</th>
                    <th className={thClass}>Source</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.map((row, i) => {
                    const changed = row.price !== saved[i]?.price || row.credits !== saved[i]?.credits;
                    const perCredit =
                      row.unlimitedCredits || !row.credits ? null : row.price / row.credits;
                    return (
                      <tr key={row.tier} className={trClass}>
                        <td className={tdClass}>
                          <span className="font-medium text-slate-900 dark:text-white">{row.name}</span>
                          {changed && <span className="ml-2 text-xs text-amber-700 dark:text-amber-400">Edited</span>}
                        </td>
                        <td className={tdClass}>
                          <div className="relative w-32">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              aria-label={`${row.name} monthly price`}
                              value={row.price}
                              onChange={(e) => update(row.tier, 'price', e.target.value)}
                              disabled={row.tier === 'free'}
                              min={0}
                              step={1}
                              className={cx(inputClass, 'pl-7 tabular-nums')}
                            />
                          </div>
                        </td>
                        <td className={tdClass}>
                          {row.unlimitedCredits ? (
                            <span className="text-slate-500">Unlimited (own API key)</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                inputMode="numeric"
                                aria-label={`${row.name} credits`}
                                value={row.credits ?? 0}
                                onChange={(e) => update(row.tier, 'credits', e.target.value)}
                                min={0}
                                step={10}
                                className={cx(inputClass, 'w-28 tabular-nums')}
                              />
                              {row.tier === 'free' && <span className="text-xs text-slate-500">one-time</span>}
                            </div>
                          )}
                        </td>
                        <td className={cx(tdClass, 'text-right tabular-nums text-slate-500')}>
                          {perCredit === null || row.tier === 'free' ? '—' : `$${perCredit.toFixed(3)}`}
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
            Free plan price is fixed at $0. Plan features and limits are set in code and are not affected.
          </p>
        </>
      )}
    </>
  );
}
