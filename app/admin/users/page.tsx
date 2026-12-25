'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import {
  PageHeader,
  Panel,
  Badge,
  Tabs,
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
import { useFeedback } from '@/components/ui/feedback';
import { adminFetch, errorMessage, formatDate, formatRelative, tierLabel } from '@/lib/admin-client';

interface User {
  id: string;
  email: string;
  name?: string | null;
  niche?: string | null;
  role: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  subscriptionTier: string;
  subscriptionStatus: string;
  billingPeriod: 'monthly' | 'yearly';
  aiGenerationsUsed: number;
  aiGenerationsLimit: number;
  scheduledPostsUsed: number;
  scheduledPostsLimit: number;
  activeLinkedInAccounts: number;
  linkedInAccountLimit: number;
  _count: { posts: number; apiKeys: number };
}

type Filter = 'all' | 'active' | 'inactive' | 'admins';

function currentAdminId(): string | null {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}').id ?? null;
  } catch {
    return null;
  }
}

export default function AdminUsersPage() {
  const { toast, confirm } = useFeedback();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch('/api/admin/users');
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not load users.'));
      setUsers(await res.json());
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSelfId(currentAdminId());
    load();
  }, [load]);

  const counts = useMemo(
    () => ({
      all: users.length,
      active: users.filter((u) => u.isActive).length,
      inactive: users.filter((u) => !u.isActive).length,
      admins: users.filter((u) => u.role === 'admin').length,
    }),
    [users]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'active' && !u.isActive) return false;
      if (filter === 'inactive' && u.isActive) return false;
      if (filter === 'admins' && u.role !== 'admin') return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.name ?? '').toLowerCase().includes(q) ||
        (u.niche ?? '').toLowerCase().includes(q)
      );
    });
  }, [users, filter, query]);

  const paged = usePaged(visible, 25);

  const toggleStatus = async (user: User) => {
    const next = !user.isActive;
    if (!next) {
      const ok = await confirm({
        title: `Deactivate ${user.name || user.email}?`,
        description: 'They will be signed out of the app and cannot sign in until you reactivate them.',
        confirmLabel: 'Deactivate',
      });
      if (!ok) return;
    }
    setBusyId(user.id);
    // Optimistic update, rolled back on failure.
    setUsers((list) => list.map((u) => (u.id === user.id ? { ...u, isActive: next } : u)));
    try {
      const res = await adminFetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: next }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not update user.'));
      toast(next ? 'User reactivated' : 'User deactivated');
    } catch (e) {
      setUsers((list) => list.map((u) => (u.id === user.id ? { ...u, isActive: user.isActive } : u)));
      toast(e instanceof Error ? e.message : 'Could not update user.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (user: User) => {
    const ok = await confirm({
      title: `Delete ${user.name || user.email}?`,
      description: `This permanently deletes the account, its ${user._count.posts} posts and all related data. This cannot be undone.`,
      confirmLabel: 'Delete user',
    });
    if (!ok) return;
    setBusyId(user.id);
    try {
      const res = await adminFetch(`/api/admin/users/${user.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not delete user.'));
      setUsers((list) => list.filter((u) => u.id !== user.id));
      toast('User deleted');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not delete user.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const statusBadge = (u: User) =>
    u.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Deactivated</Badge>;

  const planCell = (u: User) => (
    <div className="flex items-center gap-1.5">
      <span className="text-slate-900 dark:text-white">{tierLabel(u.subscriptionTier)}</span>
      {u.subscriptionStatus === 'trial' && <Badge tone="amber">Trial</Badge>}
    </div>
  );

  const actions = (u: User) => {
    const isSelf = u.id === selfId;
    if (isSelf) return <span className="text-xs text-slate-400">You</span>;
    return (
      <div className="flex items-center justify-end gap-1">
        <button
          onClick={() => toggleStatus(u)}
          disabled={busyId === u.id}
          className={buttonClass('ghost', 'sm')}
        >
          {u.isActive ? 'Deactivate' : 'Reactivate'}
        </button>
        {u.role !== 'admin' && (
          <button
            onClick={() => remove(u)}
            disabled={busyId === u.id}
            className={cx(buttonClass('ghost', 'sm'), 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30')}
            aria-label={`Delete ${u.email}`}
            title="Delete user"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <PageHeader title="Users" description="Accounts, plans and access." />

      {loading ? (
        <Loading label="Loading users…" />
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
              label="Filter users"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All', count: counts.all },
                { value: 'active', label: 'Active', count: counts.active },
                { value: 'inactive', label: 'Deactivated', count: counts.inactive },
                { value: 'admins', label: 'Admins', count: counts.admins },
              ]}
            />
            <div className="relative md:ml-auto md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, email or niche"
                aria-label="Search users"
                className={cx(inputClass, 'pl-9')}
              />
            </div>
          </div>

          {visible.length === 0 ? (
            <EmptyState
              title="No users match"
              description={query ? `Nothing found for “${query}”.` : 'No users in this view.'}
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className={thClass}>User</th>
                      <th className={thClass}>Plan</th>
                      <th className={cx(thClass, 'text-right')}>AI gens</th>
                      <th className={cx(thClass, 'text-right')}>Scheduled</th>
                      <th className={cx(thClass, 'text-right')}>Accounts</th>
                      <th className={thClass}>Last sign-in</th>
                      <th className={thClass}>Status</th>
                      <th className={thClass}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.pageItems.map((u) => (
                      <tr key={u.id} className={trClass}>
                        <td className={tdClass}>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-900 dark:text-white">{u.name || '—'}</span>
                            {u.role === 'admin' && <Badge tone="blue">Admin</Badge>}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                        </td>
                        <td className={tdClass}>{planCell(u)}</td>
                        <td className={cx(tdClass, 'text-right tabular-nums')}>
                          <span className="text-slate-900 dark:text-white">{u.aiGenerationsUsed}</span>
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
                        <td className={tdClass} title={u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : undefined}>
                          {formatRelative(u.lastLoginAt)}
                        </td>
                        <td className={tdClass}>{statusBadge(u)}</td>
                        <td className={cx(tdClass, 'text-right')}>{actions(u)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile list */}
              <ul className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {paged.pageItems.map((u) => (
                  <li key={u.id} className="px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm text-slate-900 dark:text-white truncate">
                            {u.name || u.email}
                          </span>
                          {u.role === 'admin' && <Badge tone="blue">Admin</Badge>}
                        </div>
                        {u.name && <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{u.email}</div>}
                      </div>
                      {statusBadge(u)}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>{tierLabel(u.subscriptionTier)}{u.subscriptionStatus === 'trial' ? ' (trial)' : ''}</span>
                      <span className="tabular-nums">{u.aiGenerationsUsed}/{u.aiGenerationsLimit} AI gens</span>
                      <span className="tabular-nums">{u.scheduledPostsUsed}/{u.scheduledPostsLimit} scheduled</span>
                      <span className="tabular-nums">{u.activeLinkedInAccounts}/{u.linkedInAccountLimit} accounts</span>
                      <span>Joined {formatDate(u.createdAt)}</span>
                    </div>
                    <div className="mt-2">{actions(u)}</div>
                  </li>
                ))}
              </ul>
              <Pagination page={paged.page} pageCount={paged.pageCount} onChange={paged.setPage} range={paged.range} />
            </>
          )}
        </Panel>
      )}
    </>
  );
}
