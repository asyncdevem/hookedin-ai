'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import {
  PageHeader,
  Panel,
  StatCard,
  Loading,
  EmptyState,
  Notice,
  buttonClass,
  inputClass,
  thClass,
  tdClass,
  trClass,
  cx,
  usePaged,
  Pagination,
} from '@/components/ui/primitives';
import { adminFetch, errorMessage, tierLabel } from '@/lib/admin-client';

interface UsageUser {
  id: string;
  email: string;
  name: string | null;
  subscriptionTier: string;
  aiGenerationsUsed: number;
  aiGenerationsLimit: number;
  scheduledPostsUsed: number;
  scheduledPostsLimit: number;
  activeLinkedInAccounts: number;
  linkedInAccountLimit: number;
}

export default function UsageManagementPage() {
  const [users, setUsers] = useState<UsageUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch('/api/admin/users');
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not load usage.'));
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load usage.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.email.toLowerCase().includes(q) || (u.name ?? '').toLowerCase().includes(q)
    );
  }, [users, search]);

  const paged = usePaged(visible, 25);
  const totalAiUsed = users.reduce((sum, u) => sum + (u.aiGenerationsUsed || 0), 0);
  const totalScheduledUsed = users.reduce((sum, u) => sum + (u.scheduledPostsUsed || 0), 0);
  const atAiLimit = users.filter((u) => u.aiGenerationsLimit > 0 && u.aiGenerationsUsed >= u.aiGenerationsLimit).length;

  return (
    <>
      <PageHeader
        title="Usage"
        description="Monthly AI generation, scheduling, and LinkedIn account usage across all users. Credits are retired."
        actions={
          <Link href="/admin/trials" className={buttonClass('secondary')}>
            Grant trial instead
          </Link>
        }
      />

      <div className="mb-4">
        <Notice tone="info">
          Credits as a currency have been retired in favor of monthly plan limits (reset on the 1st of each UTC month). To give a customer higher limits, grant a Pro or Business trial or issue a coupon.
        </Notice>
      </div>

      {loading ? (
        <Loading label="Loading usage…" />
      ) : loadError ? (
        <Notice tone="error">
          {loadError}{' '}
          <button onClick={load} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </Notice>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-6 max-w-3xl">
            <StatCard label="AI gens this month" value={totalAiUsed.toLocaleString()} />
            <StatCard label="Scheduled this month" value={totalScheduledUsed.toLocaleString()} />
            <StatCard label="Users at AI limit" value={atAiLimit.toLocaleString()} />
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
                      <th className={cx(thClass, 'text-right')}>AI generations</th>
                      <th className={cx(thClass, 'text-right')}>Scheduled posts</th>
                      <th className={cx(thClass, 'text-right')}>LinkedIn accounts</th>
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
                              u.aiGenerationsUsed >= u.aiGenerationsLimit
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : 'text-slate-900 dark:text-white font-medium'
                            }
                          >
                            {u.aiGenerationsUsed}
                          </span>
                          <span className="text-slate-400"> / {u.aiGenerationsLimit}</span>
                        </td>
                        <td className={cx(tdClass, 'text-right tabular-nums')}>
                          <span className="text-slate-900 dark:text-white">{u.scheduledPostsUsed}</span>
                          <span className="text-slate-400"> / {u.scheduledPostsLimit.toLocaleString()}</span>
                        </td>
                        <td className={cx(tdClass, 'text-right tabular-nums')}>
                          <span className="text-slate-900 dark:text-white">{u.activeLinkedInAccounts}</span>
                          <span className="text-slate-400"> / {u.linkedInAccountLimit}</span>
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
    </>
  );
}
