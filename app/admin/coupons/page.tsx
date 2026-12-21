'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Copy, Check, Trash2 } from 'lucide-react';
import {
  PageHeader,
  Panel,
  Badge,
  Tabs,
  Loading,
  EmptyState,
  Notice,
  Modal,
  Field,
  buttonClass,
  inputClass,
  textareaClass,
  thClass,
  tdClass,
  trClass,
  cx,
} from '@/components/admin/ui';
import { useAdminFeedback } from '@/components/admin/feedback';
import { adminFetch, errorMessage, formatDate, tierLabel } from '@/lib/admin-client';

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  tier: string;
  durationMonths: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
  creator: { name: string | null; email: string };
  usages: Array<{ user: { email: string; name: string | null }; usedAt: string }>;
}

type CouponState = 'active' | 'paused' | 'expired' | 'used-up';
type Filter = 'all' | 'active' | 'inactive';
type CouponTier = 'starter' | 'pro' | 'business';

function couponState(c: Coupon): CouponState {
  if (c.expiresAt && new Date(c.expiresAt) < new Date()) return 'expired';
  if (c.maxUses !== null && c.usedCount >= c.maxUses) return 'used-up';
  return c.isActive ? 'active' : 'paused';
}

const STATE_BADGE: Record<CouponState, React.ReactNode> = {
  active: <Badge tone="green">Active</Badge>,
  paused: <Badge>Paused</Badge>,
  expired: <Badge tone="red">Expired</Badge>,
  'used-up': <Badge tone="amber">Used up</Badge>,
};

export default function CouponsManagementPage() {
  const { toast, confirm } = useAdminFeedback();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [copied, setCopied] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [formError, setFormError] = useState('');

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [tier, setTier] = useState<CouponTier>('pro');
  const [durationMonths, setDurationMonths] = useState(1);
  const [maxUses, setMaxUses] = useState<number | ''>('');
  const [expiresAt, setExpiresAt] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch('/api/admin/coupons');
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not load coupons.'));
      const data = await res.json();
      setCoupons(data.coupons ?? []);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load coupons.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(
    () => ({
      all: coupons.length,
      active: coupons.filter((c) => couponState(c) === 'active').length,
      inactive: coupons.filter((c) => couponState(c) !== 'active').length,
    }),
    [coupons]
  );

  const visible = coupons.filter((c) => {
    if (filter === 'active') return couponState(c) === 'active';
    if (filter === 'inactive') return couponState(c) !== 'active';
    return true;
  });

  const resetForm = () => {
    setCode('');
    setDescription('');
    setTier('pro');
    setDurationMonths(1);
    setMaxUses('');
    setExpiresAt('');
    setFormError('');
  };

  const closeCreate = () => {
    setShowCreate(false);
    resetForm();
  };

  const create = async () => {
    if (!code.trim()) {
      setFormError('Enter a coupon code.');
      return;
    }
    setProcessing(true);
    setFormError('');
    try {
      const res = await adminFetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim(),
          description: description.trim() || null,
          tier,
          durationMonths,
          maxUses: maxUses === '' ? null : maxUses,
          expiresAt: expiresAt || null,
        }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not create coupon.'));
      toast(`Coupon ${code.trim()} created`);
      closeCreate();
      load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not create coupon.');
    } finally {
      setProcessing(false);
    }
  };

  const toggleActive = async (c: Coupon) => {
    setCoupons((list) => list.map((x) => (x.id === c.id ? { ...x, isActive: !c.isActive } : x)));
    try {
      const res = await adminFetch(`/api/admin/coupons/${c.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not update coupon.'));
      toast(c.isActive ? `${c.code} paused` : `${c.code} resumed`);
    } catch (e) {
      setCoupons((list) => list.map((x) => (x.id === c.id ? { ...x, isActive: c.isActive } : x)));
      toast(e instanceof Error ? e.message : 'Could not update coupon.', 'error');
    }
  };

  const remove = async (c: Coupon) => {
    const ok = await confirm({
      title: `Delete coupon ${c.code}?`,
      description:
        c.usedCount > 0
          ? `It has been redeemed ${c.usedCount} times. Existing redemptions are not reversed.`
          : 'This cannot be undone.',
      confirmLabel: 'Delete coupon',
    });
    if (!ok) return;
    try {
      const res = await adminFetch(`/api/admin/coupons/${c.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not delete coupon.'));
      setCoupons((list) => list.filter((x) => x.id !== c.id));
      toast('Coupon deleted');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not delete coupon.', 'error');
    }
  };

  const copyCode = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast('Could not copy to clipboard', 'error');
    }
  };

  const codeCell = (c: Coupon) => (
    <div className="flex items-center gap-1.5">
      <code className="font-mono text-sm font-medium text-slate-900 dark:text-white">{c.code}</code>
      <button
        onClick={() => copyCode(c.code)}
        className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
        aria-label={`Copy ${c.code}`}
        title="Copy code"
      >
        {copied === c.code ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </div>
  );

  const rowActions = (c: Coupon) => {
    const state = couponState(c);
    return (
      <div className="flex items-center justify-end gap-1">
        {(state === 'active' || state === 'paused') && (
          <button onClick={() => toggleActive(c)} className={buttonClass('ghost', 'sm')}>
            {c.isActive ? 'Pause' : 'Resume'}
          </button>
        )}
        <button
          onClick={() => remove(c)}
          className={cx(buttonClass('ghost', 'sm'), 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30')}
          aria-label={`Delete ${c.code}`}
          title="Delete coupon"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    );
  };

  const uses = (c: Coupon) => `${c.usedCount} / ${c.maxUses ?? '∞'}`;
  const duration = (c: Coupon) => `${c.durationMonths} month${c.durationMonths === 1 ? '' : 's'}`;

  return (
    <>
      <PageHeader
        title="Coupons"
        description="Codes that unlock a paid plan for a fixed number of months."
        actions={
          <button onClick={() => setShowCreate(true)} className={buttonClass('primary')}>
            <Plus className="w-4 h-4" aria-hidden />
            New coupon
          </button>
        }
      />

      {loading ? (
        <Loading label="Loading coupons…" />
      ) : loadError ? (
        <Notice tone="error">
          {loadError}{' '}
          <button onClick={load} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </Notice>
      ) : coupons.length === 0 ? (
        <Panel padded={false}>
          <EmptyState
            title="No coupons yet"
            description="Create a code to give beta testers or partners access to a paid plan."
            action={
              <button onClick={() => setShowCreate(true)} className={buttonClass('primary')}>
                New coupon
              </button>
            }
          />
        </Panel>
      ) : (
        <Panel padded={false}>
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <Tabs
              label="Filter coupons"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All', count: counts.all },
                { value: 'active', label: 'Active', count: counts.active },
                { value: 'inactive', label: 'Inactive', count: counts.inactive },
              ]}
            />
          </div>

          {visible.length === 0 ? (
            <EmptyState title="No coupons in this view" />
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className={thClass}>Code</th>
                      <th className={thClass}>Unlocks</th>
                      <th className={cx(thClass, 'text-right')}>Uses</th>
                      <th className={thClass}>Expires</th>
                      <th className={thClass}>Status</th>
                      <th className={thClass}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((c) => (
                      <tr key={c.id} className={trClass}>
                        <td className={tdClass}>
                          {codeCell(c)}
                          {c.description && (
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{c.description}</div>
                          )}
                        </td>
                        <td className={tdClass}>
                          {tierLabel(c.tier)} <span className="text-slate-400">· {duration(c)}</span>
                        </td>
                        <td
                          className={cx(tdClass, 'text-right tabular-nums')}
                          title={c.usages.length ? c.usages.slice(0, 5).map((u) => u.user.email).join('\n') : undefined}
                        >
                          {uses(c)}
                        </td>
                        <td className={tdClass}>{formatDate(c.expiresAt, 'Never')}</td>
                        <td className={tdClass}>{STATE_BADGE[couponState(c)]}</td>
                        <td className={cx(tdClass, 'text-right')}>{rowActions(c)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {visible.map((c) => (
                  <li key={c.id} className="px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      {codeCell(c)}
                      {STATE_BADGE[couponState(c)]}
                    </div>
                    {c.description && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{c.description}</p>}
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>{tierLabel(c.tier)} · {duration(c)}</span>
                      <span className="tabular-nums">{uses(c)} uses</span>
                      <span>Expires {formatDate(c.expiresAt, 'never')}</span>
                    </div>
                    <div className="mt-2">{rowActions(c)}</div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      )}

      {showCreate && (
        <Modal
          title="New coupon"
          onClose={closeCreate}
          busy={processing}
          footer={
            <>
              <button onClick={closeCreate} disabled={processing} className={buttonClass('secondary')}>
                Cancel
              </button>
              <button onClick={create} disabled={processing || !code.trim()} className={buttonClass('primary')}>
                {processing ? 'Creating…' : 'Create coupon'}
              </button>
            </>
          }
        >
          {formError && <Notice tone="error">{formError}</Notice>}
          <Field label="Code" htmlFor="coupon-code" required hint="Letters and numbers. Customers enter this on the redeem page.">
            <input
              id="coupon-code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
              placeholder="BETA2026"
              className={cx(inputClass, 'font-mono')}
              autoComplete="off"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Plan" htmlFor="coupon-tier">
              <select id="coupon-tier" value={tier} onChange={(e) => setTier(e.target.value as CouponTier)} className={inputClass}>
                <option value="starter">Starter</option>
                <option value="pro">Pro</option>
                <option value="business">Business</option>
              </select>
            </Field>
            <Field label="Months" htmlFor="coupon-months">
              <input
                id="coupon-months"
                type="number"
                value={durationMonths}
                onChange={(e) => setDurationMonths(Math.min(12, Math.max(1, parseInt(e.target.value) || 1)))}
                min={1}
                max={12}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Max uses" htmlFor="coupon-max" hint="Empty = unlimited">
              <input
                id="coupon-max"
                type="number"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value) || 1))}
                min={1}
                placeholder="Unlimited"
                className={inputClass}
              />
            </Field>
            <Field label="Expires" htmlFor="coupon-expires" hint="Optional">
              <input
                id="coupon-expires"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Internal note" htmlFor="coupon-desc" hint="Only admins see this.">
            <textarea
              id="coupon-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Beta tester cohort, March"
              rows={2}
              className={textareaClass}
            />
          </Field>
        </Modal>
      )}
    </>
  );
}
