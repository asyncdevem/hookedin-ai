'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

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
    totalBlogs?: number;
    publishedBlogs?: number;
  };
  dailyPosts: Array<{ date: string; count: number }>;
  topUsers: Array<{
    id: string;
    email: string;
    name?: string;
    _count: { posts: number };
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    createdAt: string;
    user: { email: string; name?: string };
  }>;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    
    if (!token || !user) {
      router.push('/login');
      return;
    }

    const userData = JSON.parse(user);
    if (userData.role !== 'admin') {
      router.push('/dashboard');
      return;
    }

    fetchAnalytics(token);
  }, [router]);

  const fetchAnalytics = async (token: string) => {
    try {
      const res = await fetch('/api/admin/analytics', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (!res.ok) {
        setError('Failed to load analytics');
        setLoading(false);
        return;
      }

      const data = await res.json();
      setAnalytics(data);
    } catch {
      setError('Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-900">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-zinc-600 dark:text-zinc-400">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-red-600">{error || 'Failed to load'}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-900">
      <nav className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <div className="flex gap-4">
            <Link href="/admin/users" className="text-sm hover:text-zinc-600 dark:hover:text-zinc-400">
              Users
            </Link>
            <Link href="/admin/blogs" className="text-sm hover:text-zinc-600 dark:hover:text-zinc-400">
              Blogs
            </Link>
            <Link href="/admin/payments" className="text-sm hover:text-zinc-600 dark:hover:text-zinc-400">
              Payments
            </Link>
            <Link href="/admin/scheduler" className="text-sm hover:text-zinc-600 dark:hover:text-zinc-400">
              Scheduler
            </Link>
            <Link href="/admin/settings" className="text-sm hover:text-zinc-600 dark:hover:text-zinc-400">
              Settings
            </Link>
            <Link href="/dashboard" className="text-sm hover:text-zinc-600 dark:hover:text-zinc-400">
              User View
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-3xl font-bold">Platform Analytics</h2>
          <div className="flex gap-2">
            <a
              href="/api/admin/export?type=users"
              className="px-4 py-2 text-sm border border-zinc-300 dark:border-zinc-600 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-700"
            >
              Export Users CSV
            </a>
            <a
              href="/api/admin/export?type=posts"
              className="px-4 py-2 text-sm border border-zinc-300 dark:border-zinc-600 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-700"
            >
              Export Posts CSV
            </a>
          </div>
        </div>

        <div className="grid md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white dark:bg-zinc-800 rounded-lg p-6 shadow-sm">
            <div className="text-sm text-zinc-600 dark:text-zinc-400 mb-1">Total Users</div>
            <div className="text-3xl font-bold">{analytics.overview.totalUsers}</div>
            <div className="text-xs text-zinc-500 mt-2">
              {analytics.overview.activeUsers} active
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-800 rounded-lg p-6 shadow-sm">
            <div className="text-sm text-zinc-600 dark:text-zinc-400 mb-1">Total Posts</div>
            <div className="text-3xl font-bold">{analytics.overview.totalPosts}</div>
            <div className="text-xs text-zinc-500 mt-2">
              {analytics.overview.postsToday} today
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-800 rounded-lg p-6 shadow-sm">
            <div className="text-sm text-zinc-600 dark:text-zinc-400 mb-1">This Week</div>
            <div className="text-3xl font-bold">{analytics.overview.postsThisWeek}</div>
            <div className="text-xs text-zinc-500 mt-2">
              {analytics.overview.usersThisWeek} new users
            </div>
          </div>

          <Link href="/admin/blogs" className="bg-white dark:bg-zinc-800 rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="text-sm text-zinc-600 dark:text-zinc-400 mb-1">Blog Posts</div>
            <div className="text-3xl font-bold">{analytics.overview.totalBlogs || 0}</div>
            <div className="text-xs text-zinc-500 mt-2">
              {analytics.overview.publishedBlogs || 0} published
            </div>
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="bg-white dark:bg-zinc-800 rounded-lg p-6 shadow-sm">
            <h3 className="text-lg font-semibold mb-4">Top Users by Posts</h3>
            <div className="space-y-3">
              {analytics.topUsers.map((user) => (
                <div key={user.id} className="flex justify-between items-center">
                  <div>
                    <div className="font-medium">{user.name || user.email}</div>
                    <div className="text-xs text-zinc-500">{user.email}</div>
                  </div>
                  <div className="text-sm font-semibold">{user._count.posts} posts</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-800 rounded-lg p-6 shadow-sm">
            <h3 className="text-lg font-semibold mb-4">Daily Posts (Last 7 Days)</h3>
            <div className="space-y-2">
              {analytics.dailyPosts.map((day) => (
                <div key={day.date} className="flex justify-between items-center">
                  <div className="text-sm">{new Date(day.date).toLocaleDateString()}</div>
                  <div className="flex items-center gap-2">
                    <div className="h-2 bg-black dark:bg-white rounded" style={{ width: `${Math.min(day.count * 10, 200)}px` }} />
                    <div className="text-sm font-medium w-8 text-right">{day.count}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-800 rounded-lg p-6 shadow-sm">
          <h3 className="text-lg font-semibold mb-4">Recent Activity</h3>
          <div className="space-y-2">
            {analytics.recentActivity.slice(0, 15).map((activity) => (
              <div key={activity.id} className="flex justify-between items-center text-sm py-2 border-b border-zinc-100 dark:border-zinc-700 last:border-0">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs bg-zinc-100 dark:bg-zinc-700 px-2 py-1 rounded">
                    {activity.action}
                  </span>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    {activity.user.name || activity.user.email}
                  </span>
                </div>
                <div className="text-xs text-zinc-500">
                  {new Date(activity.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
