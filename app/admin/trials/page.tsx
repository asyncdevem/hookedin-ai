'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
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
  thClass,
  tdClass,
  trClass,
  cx,
  usePaged,
  Pagination,
} from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';
import { adminFetch, errorMessage, formatDate, tierLabel } from '@/lib/admin-client';

interface TrialUser {
  id: string;
  email: string;
  name: string | null;
  subscriptionTier: string;
  subscriptionStatus: string;
  trialEndsAt: string | null;
  trialGrantedAt: string | null;
  usedCouponCode: string | null;
  createdAt: string;
  trialGranter: { name: string | null; email: string } | null;
}

type Filter = 'all' | 'active' | 'expired' | 'eligible';
type TrialTier = 'starter' | 'pro' | 'business';

const isTrialActive = (u: TrialUser) => !!u.trialEndsAt && new Date(u.trialEndsAt) > new Date();
const isEligible = (u: TrialUser) => !isTrialActive(u) && u.subscriptionStatus !== 'active';

export default function TrialsManagementPage() {
  const { toast, confirm } = useFeedback();
  const [users, setUsers] = useState<TrialUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [grantFor, setGrantFor] = useState<TrialUser | null>(null);
  const [duration, setDuration] = useState<'1week' | '1month'>('1month');
  const [tier, setTier] = useState<TrialTier>('pro');
  const [processing, setProcessing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch('/api/admin/trials');
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not load users.'));
      const data = await res.json();
      setUsers(data.users ?? []);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(
    () => ({
      all: users.length,
      active: users.filter(isTrialActive).length,
      expired: users.filter((u) => u.trialEndsAt && !isTrialActive(u)).length,
      eligible: users.filter(isEligible).length,
    }),
    [users]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'active' && !isTrialActive(u)) return false;
      if (filter === 'expired' && !(u.trialEndsAt && !isTrialActive(u))) return false;
      if (filter === 'eligible' && !isEligible(u)) return false;
      if (!q) return true;
      return u.email.toLowerCase().includes(q) || (u.name ?? '').toLowerCase().includes(q);
    });
  }, [users, filter, search]);

  const paged = usePaged(visible, 25);

  const closeGrant = () => {
    setGrantFor(null);
    setDuration('1month');
    setTier('pro');
  };

  const grant = async () => {
    if (!grantFor) return;
    setProcessing(true);
    try {
      const res = await adminFetch('/api/admin/trials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: grantFor.id, duration, tier }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not grant trial.'));
      toast(`${tierLabel(tier)} trial granted to ${grantFor.name || grantFor.email}`);
      closeGrant();
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not grant trial.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const revoke = async (u: TrialUser) => {
    const ok = await confirm({
      title: `Revoke trial for ${u.name || u.email}?`,
      description: 'The trial ends now and the account moves to the Free plan.',
      confirmLabel: 'Revoke trial',
    });
    if (!ok) return;
    try {
      const res = await adminFetch(`/api/admin/trials?userId=${encodeURIComponent(u.id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not revoke trial.'));
      toast('Trial revoked');
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not revoke trial.', 'error');
    }
  };

  const trialCell = (u: TrialUser) => {
    if (isTrialActive(u)) return <Badge tone="amber">Ends {formatDate(u.trialEndsAt)}</Badge>;
    if (u.trialEndsAt) return <span className="text-slate-500">Ended {formatDate(u.trialEndsAt)}</span>;
    return <span className="text-slate-400">—</span>;
  };

  const actionCell = (u: TrialUser) => {
    if (isTrialActive(u)) {
      return (
        <button onClick={() => revoke(u)} className={cx(buttonClass('ghost', 'sm'), 'text-red-600 dark:text-red-400')}>
          Revoke
        </button>
      );
    }
    if (isEligible(u)) {
      return (
        <button onClick={() => setGrantFor(u)} className={buttonClass('secondary', 'sm')}>
          Grant trial
        </button>
      );
    }
    return <span className="text-xs text-slate-400">Paying customer</span>;
  };

  return (
    <>
      <PageHeader title="Trials" description="Give customers temporary access to a paid plan." />

      {loading ? (
        <Loading label="Loading trials…" />
      ) : loadError ? (
        <Notice tone="error">
          {loadError}{' '}
          <button onClick={load} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </Notice>
      ) : (
        <Panel padded={false}>
          <div className="flex flex-col md:flex-row md:items-center gap-3 p-4 border-b border-slate-200 dark:border-slate-800">
            <Tabs
              label="Filter trials"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All', count: counts.all },
                { value: 'active', label: 'On trial', count: counts.active },
                { value: 'expired', label: 'Ended', count: counts.expired },
                { value: 'eligible', label: 'Eligible', count: counts.eligible },
              ]}
            />
            <div className="relative md:ml-auto md:w-72">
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
            <EmptyState title="No users in this view" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px]">
                <thead>
                  <tr>
                    <th className={thClass}>User</th>
                    <th className={thClass}>Plan</th>
                    <th className={thClass}>Trial</th>
                    <th className={thClass}>Granted by</th>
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
                      <td className={tdClass}>{trialCell(u)}</td>
                      <td className={tdClass}>
                        {u.usedCouponCode ? (
                          <span>
                            Coupon <code className="font-mono text-xs">{u.usedCouponCode}</code>
                          </span>
                        ) : (
                          u.trialGranter?.name || u.trialGranter?.email || <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className={cx(tdClass, 'text-right')}>{actionCell(u)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={paged.page} pageCount={paged.pageCount} onChange={paged.setPage} range={paged.range} />
        </Panel>
      )}

      {grantFor && (
        <Modal
          title="Grant trial"
          description={grantFor.name ? `${grantFor.name} · ${grantFor.email}` : grantFor.email}
          onClose={closeGrant}
          busy={processing}
          footer={
            <>
              <button onClick={closeGrant} disabled={processing} className={buttonClass('secondary')}>
                Cancel
              </button>
              <button onClick={grant} disabled={processing} className={buttonClass('primary')}>
                {processing ? 'Granting…' : 'Grant trial'}
              </button>
            </>
          }
        >
          <Field label="Plan" htmlFor="trial-tier">
            <select id="trial-tier" value={tier} onChange={(e) => setTier(e.target.value as TrialTier)} className={inputClass}>
              <option value="starter">Starter</option>
              <option value="pro">Pro</option>
              <option value="business">Business</option>
            </select>
          </Field>
          <Field label="Length" htmlFor="trial-duration">
            <select
              id="trial-duration"
              value={duration}
              onChange={(e) => setDuration(e.target.value as '1week' | '1month')}
              className={inputClass}
            >
              <option value="1week">1 week</option>
              <option value="1month">1 month</option>
            </select>
          </Field>
        </Modal>
      )}
    </>
  );
}
