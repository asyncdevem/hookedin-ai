'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  PageHeader,
  Panel,
  StatCard,
  Loading,
  EmptyState,
  Notice,
  Modal,
  Field,
  buttonClass,
  inputClass,
  thClass,
  tdClass,
  trClass,
  cx,
  usePaged,
  Pagination,
} from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';
import { adminFetch, errorMessage, formatDate, tierLabel } from '@/lib/admin-client';

interface CreditUser {
  id: string;
  email: string;
  name: string | null;
  creditsRemaining: number;
  creditsTotal: number;
  creditsResetDate: string | null;
  subscriptionTier: string;
}

const QUICK_AMOUNTS = [5, 10, 50, 100];

export default function CreditsManagementPage() {
  const { toast } = useFeedback();
  const [users, setUsers] = useState<CreditUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<CreditUser | null>(null);
  const [amount, setAmount] = useState(10);
  const [reason, setReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch('/api/admin/users');
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not load users.'));
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // BYOK users generate with their own key, so credits do not apply to them.
  const creditUsers = useMemo(() => users.filter((u) => u.subscriptionTier !== 'byok'), [users]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return creditUsers;
    return creditUsers.filter(
      (u) => u.email.toLowerCase().includes(q) || (u.name ?? '').toLowerCase().includes(q)
    );
  }, [creditUsers, search]);

  const paged = usePaged(visible, 25);
  const outstanding = creditUsers.reduce((sum, u) => sum + (u.creditsRemaining || 0), 0);
  const empty = creditUsers.filter((u) => (u.creditsRemaining || 0) === 0).length;

  const closeModal = () => {
    setSelected(null);
    setAmount(10);
    setReason('');
  };

  const addCredits = async () => {
    if (!selected || amount < 1 || !reason.trim()) return;
    setProcessing(true);
    try {
      const res = await adminFetch('/api/admin/credits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selected.id, amount, reason: reason.trim() }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not add credits.'));
      toast(`Added ${amount} credits to ${selected.name || selected.email}`);
      closeModal();
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add credits.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <>
      <PageHeader title="Credits" description="Balances for credit-based plans. Add credits for support cases or promotions." />

      {loading ? (
        <Loading label="Loading balances…" />
      ) : loadError ? (
        <Notice tone="error">
          {loadError}{' '}
          <button onClick={load} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </Notice>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-6 max-w-xl">
            <StatCard label="Credits outstanding" value={outstanding.toLocaleString()} />
            <StatCard label="Users at zero" value={empty.toLocaleString()} hint="May need an upgrade prompt" />
          </div>

          <Panel padded={false}>
            <div className="p-4 border-b border-slate-200 dark:border-slate-800">
              <div className="relative md:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or email"
                  aria-label="Search users"
                  className={cx(inputClass, 'pl-9')}
                />
              </div>
            </div>

            {visible.length === 0 ? (
              <EmptyState title={search ? 'No users match your search' : 'No users yet'} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px]">
                  <thead>
                    <tr>
                      <th className={thClass}>User</th>
                      <th className={thClass}>Plan</th>
                      <th className={cx(thClass, 'text-right')}>Balance</th>
                      <th className={thClass}>Resets</th>
                      <th className={thClass}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.pageItems.map((u) => (
                      <tr key={u.id} className={trClass}>
                        <td className={tdClass}>
                          <div className="font-medium text-slate-900 dark:text-white">{u.name || '—'}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                        </td>
                        <td className={tdClass}>{tierLabel(u.subscriptionTier)}</td>
                        <td className={cx(tdClass, 'text-right tabular-nums')}>
                          <span
                            className={
                              u.creditsRemaining > 0 ? 'text-slate-900 dark:text-white font-medium' : 'text-red-600 dark:text-red-400 font-medium'
                            }
                          >
                            {u.creditsRemaining}
                          </span>
                          <span className="text-slate-400"> / {u.creditsTotal}</span>
                        </td>
                        <td className={tdClass}>
                          {u.subscriptionTier === 'free' ? (
                            <span className="text-slate-400">One-time</span>
                          ) : (
                            formatDate(u.creditsResetDate)
                          )}
                        </td>
                        <td className={cx(tdClass, 'text-right')}>
                          <button onClick={() => setSelected(u)} className={buttonClass('secondary', 'sm')}>
                            Add credits
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination page={paged.page} pageCount={paged.pageCount} onChange={paged.setPage} range={paged.range} />
          </Panel>
        </>
      )}

      {selected && (
        <Modal
          title="Add credits"
          description={
            <>
              {selected.name || selected.email} · {tierLabel(selected.subscriptionTier)} · current balance{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">{selected.creditsRemaining}</span>
            </>
          }
          onClose={closeModal}
          busy={processing}
          footer={
            <>
              <button onClick={closeModal} disabled={processing} className={buttonClass('secondary')}>
                Cancel
              </button>
              <button
                onClick={addCredits}
                disabled={processing || amount < 1 || !reason.trim()}
                className={buttonClass('primary')}
              >
                {processing ? 'Adding…' : `Add ${amount > 0 ? amount : ''} credits`}
              </button>
            </>
          }
        >
          <Field label="Amount" htmlFor="credit-amount" required>
            <div className="flex gap-2 mb-2">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(val)}
                  aria-pressed={amount === val}
                  className={cx(
                    'flex-1 h-8 rounded-full text-sm font-medium border transition-colors',
                    amount === val
                      ? 'bg-[#0a66c2] border-[#0a66c2] text-white'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  )}
                >
                  +{val}
                </button>
              ))}
            </div>
            <input
              id="credit-amount"
              type="number"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(Math.max(0, parseInt(e.target.value) || 0))}
              min={1}
              className={inputClass}
            />
          </Field>
          <Field label="Reason" htmlFor="credit-reason" required hint="Saved to the activity log.">
            <input
              id="credit-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Refund for failed generation"
              className={inputClass}
            />
          </Field>
        </Modal>
      )}
    </>
  );
}
