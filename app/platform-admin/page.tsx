'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface DashboardStats {
  totalUsers: number;
  activePaidUsers: number;
  freeUsers: number;
  totalRevenue: number;
  monthlyRecurringRevenue: number;
  totalCreditsDistributed: number;
  totalScheduledPosts: number;
  recentActivities: Array<{
    id: string;
    action: string;
    timestamp: string;
    userEmail: string;
  }>;
  tierBreakdown: Record<string, number>;
}

export default function PlatformAdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/platform-admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-zinc-600 dark:text-zinc-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="text-center py-12">
        <p className="text-zinc-600 dark:text-zinc-400">Failed to load dashboard data</p>
        <button
          onClick={fetchDashboardStats}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">
          Platform Admin Dashboard
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400 mt-2">
          System-wide metrics and management tools
        </p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900 dark:to-blue-800 p-6 rounded-lg border border-blue-200 dark:border-blue-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-blue-700 dark:text-blue-300 font-medium">Total Users</p>
              <p className="text-3xl font-bold text-blue-900 dark:text-blue-100 mt-1">
                {stats.totalUsers.toLocaleString()}
              </p>
            </div>
            <div className="text-4xl">👥</div>
          </div>
          <div className="mt-3 text-xs text-blue-600 dark:text-blue-400">
            {stats.activePaidUsers} paid · {stats.freeUsers} free
          </div>
        </div>

        <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900 dark:to-green-800 p-6 rounded-lg border border-green-200 dark:border-green-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-green-700 dark:text-green-300 font-medium">MRR</p>
              <p className="text-3xl font-bold text-green-900 dark:text-green-100 mt-1">
                ${stats.monthlyRecurringRevenue.toLocaleString()}
              </p>
            </div>
            <div className="text-4xl">💰</div>
          </div>
          <div className="mt-3 text-xs text-green-600 dark:text-green-400">
            Monthly Recurring Revenue
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900 dark:to-purple-800 p-6 rounded-lg border border-purple-200 dark:border-purple-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-purple-700 dark:text-purple-300 font-medium">Credits Used</p>
              <p className="text-3xl font-bold text-purple-900 dark:text-purple-100 mt-1">
                {stats.totalCreditsDistributed.toLocaleString()}
              </p>
            </div>
            <div className="text-4xl">⚡</div>
          </div>
          <div className="mt-3 text-xs text-purple-600 dark:text-purple-400">
            This month
          </div>
        </div>

        <div className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-900 dark:to-orange-800 p-6 rounded-lg border border-orange-200 dark:border-orange-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-orange-700 dark:text-orange-300 font-medium">Scheduled Posts</p>
              <p className="text-3xl font-bold text-orange-900 dark:text-orange-100 mt-1">
                {stats.totalScheduledPosts.toLocaleString()}
              </p>
            </div>
            <div className="text-4xl">📅</div>
          </div>
          <div className="mt-3 text-xs text-orange-600 dark:text-orange-400">
            Active scheduling
          </div>
        </div>
      </div>

      {/* Tier Breakdown */}
      <div className="bg-white dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700 p-6">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-4">
          Subscription Tier Breakdown
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {Object.entries(stats.tierBreakdown).map(([tier, count]) => (
            <div key={tier} className="text-center p-4 bg-zinc-50 dark:bg-zinc-700 rounded-lg">
              <p className="text-2xl font-bold text-zinc-900 dark:text-white">{count}</p>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 capitalize">{tier}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700 p-6">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-4">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/platform-admin/subscriptions"
            className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">💳</span>
              <div>
                <p className="font-semibold text-blue-900 dark:text-blue-100">Manage Subscriptions</p>
                <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                  Create, renew, or upgrade user subscriptions
                </p>
              </div>
            </div>
          </Link>

          <Link
            href="/admin/users"
            className="p-4 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg hover:bg-purple-100 dark:hover:bg-purple-900/30 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">👤</span>
              <div>
                <p className="font-semibold text-purple-900 dark:text-purple-100">User Management</p>
                <p className="text-xs text-purple-600 dark:text-purple-400 mt-1">
                  View and manage all users
                </p>
              </div>
            </div>
          </Link>

          <Link
            href="/admin/pricing"
            className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">💵</span>
              <div>
                <p className="font-semibold text-green-900 dark:text-green-100">Pricing Config</p>
                <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                  Adjust pricing and credits dynamically
                </p>
              </div>
            </div>
          </Link>
        </div>
      </div>

      {/* System Tools */}
      <div className="bg-white dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700 p-6">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-4">
          System Tools
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-amber-900 dark:text-amber-100">🔄 Credit Reset Cron</p>
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                  Runs: 1st of month, 00:00 UTC
                </p>
                <code className="text-xs text-amber-700 dark:text-amber-300 block mt-2">
                  /api/cron/reset-credits
                </code>
              </div>
            </div>
          </div>

          <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-amber-900 dark:text-amber-100">📊 Scheduling Reset Cron</p>
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                  Runs: 1st of month, 00:05 UTC
                </p>
                <code className="text-xs text-amber-700 dark:text-amber-300 block mt-2">
                  /api/cron/reset-scheduling-count
                </code>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
          <p className="text-sm text-blue-800 dark:text-blue-200">
            <strong>QStash Configuration:</strong> Both cron jobs use Upstash QStash for reliable scheduling.
            Configure schedules in your QStash dashboard.
          </p>
        </div>
      </div>

      {/* Recent Platform Admin Activities */}
      {stats.recentActivities && stats.recentActivities.length > 0 && (
        <div className="bg-white dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700 p-6">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-4">
            Recent Platform Admin Activities
          </h2>
          <div className="space-y-2">
            {stats.recentActivities.map((activity) => (
              <div
                key={activity.id}
                className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-zinc-700 rounded-lg"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-white">
                    {activity.action}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {activity.userEmail}
                  </p>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {new Date(activity.timestamp).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Documentation Link */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
        <div className="flex items-start gap-4">
          <span className="text-3xl">📚</span>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-blue-900 dark:text-blue-100">
              Platform Admin Documentation
            </h3>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
              Learn about subscription management, QStash setup, and platform admin workflows.
            </p>
            <Link
              href="/docs/platform-admin.md"
              className="inline-block mt-3 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
            >
              View Documentation →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
