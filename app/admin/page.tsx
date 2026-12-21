'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';
import {
  PageHeader,
  Panel,
  StatCard,
  Loading,
  EmptyState,
  Notice,
  buttonClass,
} from '@/components/admin/ui';
import { useAdminFeedback } from '@/components/admin/feedback';
import { adminFetch, downloadWithAuth, formatRelative } from '@/lib/admin-client';

interface Analytics {
  overview: {
    totalUsers: number;
    activeUsers: number;
    totalPosts: number;
    postsToday: number;
    postsThisWeek: number;
    postsThisMonth: number;
    usersToday: number;
    usersThisWeek: number;
    usersThisMonth: number;
    pendingPayments?: number;
  };
  dailyPosts: Array<{ date: string; count: number }>;
  topUsers: Array<{
    id: string;
    email: string;
    name?: string | null;
    _count: { posts: number };
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    createdAt: string;
    user: { email: string; name?: string | null };
  }>;
}

/** Turns `admin_update_user` into "Admin update user". */
function actionLabel(action: string): string {
  const text = action.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The API only returns days that had posts; fill the last 7 days with zeros. */
function lastSevenDays(daily: Analytics['dailyPosts']) {
  const byDay = new Map(daily.map((d) => [new Date(d.date).toISOString().slice(0, 10), d.count]));
  const now = new Date();
  const days: Array<{ key: string; label: string; count: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    days.push({
      key,
      label: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      count: byDay.get(key) ?? 0,
    });
  }
  return days;
}

export default function AdminOverviewPage() {
  const { toast } = useAdminFeedback();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState<'users' | 'posts' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch('/api/admin/analytics');
      if (!res.ok) throw new Error();
      setAnalytics(await res.json());
    } catch {
      setError('Could not load platform data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = async (type: 'users' | 'posts') => {
    setExporting(type);
    try {
      const date = new Date().toISOString().slice(0, 10);
      await downloadWithAuth(`/api/admin/export?type=${type}`, `hookedin-${type}-${date}.csv`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed', 'error');
    } finally {
      setExporting(null);
    }
  };

  const header = (
    <PageHeader
      title="Overview"
      description="Platform activity across all accounts."
      actions={
        <>
          <button
            className={buttonClass('secondary')}
            onClick={() => exportCsv('users')}
            disabled={exporting !== null}
          >
            <Download className="w-4 h-4" aria-hidden />
            {exporting === 'users' ? 'Exporting…' : 'Users CSV'}
          </button>
          <button
            className={buttonClass('secondary')}
            onClick={() => exportCsv('posts')}
            disabled={exporting !== null}
          >
            <Download className="w-4 h-4" aria-hidden />
            {exporting === 'posts' ? 'Exporting…' : 'Posts CSV'}
          </button>
        </>
      }
    />
  );

  if (loading) {
    return (
      <>
        {header}
        <Loading label="Loading overview…" />
      </>
    );
  }

  if (error || !analytics) {
    return (
      <>
        {header}
        <Notice tone="error">
          {error || 'Could not load platform data.'}{' '}
          <button onClick={load} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </Notice>
      </>
    );
  }

  const o = analytics.overview;
  const pending = o.pendingPayments ?? 0;
  const days = lastSevenDays(analytics.dailyPosts);
  const maxDay = Math.max(1, ...days.map((d) => d.count));
  const topUsers = analytics.topUsers.filter((u) => u._count.posts > 0).slice(0, 5);

  return (
    <>
      {header}

      {pending > 0 && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-5 py-4">
          <div>
            <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
              {pending} payment {pending === 1 ? 'proof is' : 'proofs are'} waiting for review
            </p>
            <p className="text-sm text-amber-800/80 dark:text-amber-300/80">
              Customers stay on their current plan until you approve.
            </p>
          </div>
          <Link href="/admin/payments" className={buttonClass('primary')}>
            Review payments
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <StatCard
          label="Users"
          value={o.totalUsers.toLocaleString()}
          hint={`${o.activeUsers.toLocaleString()} active`}
          href="/admin/users"
        />
        <StatCard
          label="New users, 7 days"
          value={o.usersThisWeek.toLocaleString()}
          hint={`${o.usersToday} today`}
        />
        <StatCard label="Posts today" value={o.postsToday.toLocaleString()} hint={`${o.totalPosts.toLocaleString()} all time`} />
        <StatCard
          label="Posts, 7 days"
          value={o.postsThisWeek.toLocaleString()}
          hint={`${o.postsThisMonth.toLocaleString()} in 30 days`}
        />
      </div>

      <div className="grid lg:grid-cols-5 gap-4 sm:gap-6 mb-6">
        <Panel title="Posts per day" className="lg:col-span-3">
          <div className="flex items-end gap-2 sm:gap-3 h-44" role="img" aria-label="Posts created per day over the last 7 days">
            {days.map((day) => (
              <div key={day.key} className="flex-1 h-full flex flex-col items-center gap-2">
                <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">{day.count}</span>
                <div className="flex-1 w-full flex items-end justify-center">
                  <div
                    className={
                      day.count > 0
                        ? 'w-full max-w-10 rounded-t-md bg-[#0a66c2]'
                        : 'w-full max-w-10 rounded-t-md bg-slate-200 dark:bg-slate-700'
                    }
                    style={{ height: day.count > 0 ? `${Math.max(4, (day.count / maxDay) * 100)}%` : '2px' }}
                  />
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">{day.label}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Most active creators" className="lg:col-span-2" padded={false}>
          {topUsers.length === 0 ? (
            <EmptyState title="No posts yet" />
          ) : (
            <ol className="divide-y divide-slate-100 dark:divide-slate-800">
              {topUsers.map((u, i) => (
                <li key={u.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="w-4 text-sm tabular-nums text-slate-400">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {u.name || u.email}
                    </div>
                    {u.name && <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{u.email}</div>}
                  </div>
                  <span className="text-sm tabular-nums text-slate-700 dark:text-slate-300">
                    {u._count.posts} <span className="text-slate-400">posts</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <Panel title="Recent activity" padded={false}>
        {analytics.recentActivity.length === 0 ? (
          <EmptyState title="No activity recorded yet" />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {analytics.recentActivity.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <span className="text-sm text-slate-900 dark:text-white">{actionLabel(a.action)}</span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    {' · '}
                    {a.user?.name || a.user?.email || 'Unknown user'}
                  </span>
                </div>
                <time
                  dateTime={a.createdAt}
                  title={new Date(a.createdAt).toLocaleString()}
                  className="shrink-0 text-xs text-slate-500 dark:text-slate-400"
                >
                  {formatRelative(a.createdAt)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
