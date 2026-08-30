'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  TrendingUp,
  Eye,
  MousePointerClick,
  Heart,
  MessageCircle,
  Share2,
  BarChart3,
  RefreshCw,
  Calendar,
  Image as ImageIcon,
  FileText,
} from 'lucide-react';

interface AnalyticsData {
  summary: {
    totalPosts: number;
    totalImpressions: number;
    totalClicks: number;
    totalLikes: number;
    totalComments: number;
    totalShares: number;
    avgEngagementRate: number;
    totalEngagements: number;
  };
  topPosts: Array<{
    id: string;
    linkedinPostId: string;
    preview: string;
    postedAt: string;
    impressions: number;
    likes: number;
    comments: number;
    shares: number;
    engagementRate: number;
    postType: string;
    hasMedia: boolean;
  }>;
  engagementOverTime: Array<{
    date: string;
    impressions: number;
    likes: number;
    comments: number;
    shares: number;
    avgEngagementRate: number;
  }>;
  postTypePerformance: Array<{
    postType: string;
    count: number;
    avgImpressions: number;
    avgLikes: number;
    avgComments: number;
    avgShares: number;
    avgEngagementRate: number;
  }>;
  mediaPerformance: Array<{
    hasMedia: boolean;
    count: number;
    avgImpressions: number;
    avgEngagementRate: number;
  }>;
  recentPosts: Array<{
    id: string;
    linkedinPostId: string;
    preview: string;
    postedAt: string;
    impressions: number;
    clicks: number;
    likes: number;
    comments: number;
    shares: number;
    engagementRate: number;
    hasMedia: boolean;
  }>;
}

export default function AnalyticsPage() {
  const router = useRouter();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [timeframe, setTimeframe] = useState('30days');
  const [error, setError] = useState('');

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        router.push('/login');
        return;
      }

      const response = await fetch(`/api/analytics/dashboard?timeframe=${timeframe}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          router.push('/login');
          return;
        }
        throw new Error('Failed to fetch analytics');
      }

      const result = await response.json();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const syncAnalytics = async () => {
    try {
      setSyncing(true);
      const token = localStorage.getItem('token');
      if (!token) {
        router.push('/login');
        return;
      }

      const response = await fetch('/api/analytics/sync', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to sync analytics');
      }

      // Refresh data after sync
      await fetchAnalytics();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync analytics');
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [timeframe]);

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400">Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
                Analytics Dashboard
              </h1>
              <p className="text-slate-600 dark:text-slate-400">
                Track your LinkedIn post performance and engagement metrics
              </p>
            </div>
            <button
              onClick={syncAnalytics}
              disabled={syncing}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <RefreshCw size={18} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Syncing...' : 'Sync Data'}
            </button>
          </div>

          {/* Timeframe Filter */}
          <div className="flex gap-2">
            {[
              { value: '7days', label: '7 Days' },
              { value: '30days', label: '30 Days' },
              { value: '90days', label: '90 Days' },
              { value: 'all', label: 'All Time' },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => setTimeframe(option.value)}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  timeframe === option.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400">
            {error}
          </div>
        )}

        {!data || data.summary.totalPosts === 0 ? (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg p-12 text-center">
            <BarChart3 size={64} className="mx-auto mb-4 text-slate-400" />
            <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
              No Analytics Data Yet
            </h3>
            <p className="text-slate-600 dark:text-slate-400 mb-6">
              Post some content to LinkedIn to see your analytics here.
            </p>
            <button
              onClick={syncAnalytics}
              disabled={syncing}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {syncing ? 'Syncing...' : 'Sync Analytics'}
            </button>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <SummaryCard
                icon={<Eye size={24} />}
                label="Total Impressions"
                value={data.summary.totalImpressions.toLocaleString()}
                color="blue"
              />
              <SummaryCard
                icon={<Heart size={24} />}
                label="Total Likes"
                value={data.summary.totalLikes.toLocaleString()}
                color="red"
              />
              <SummaryCard
                icon={<MessageCircle size={24} />}
                label="Total Comments"
                value={data.summary.totalComments.toLocaleString()}
                color="green"
              />
              <SummaryCard
                icon={<TrendingUp size={24} />}
                label="Avg Engagement Rate"
                value={`${data.summary.avgEngagementRate}%`}
                color="purple"
              />
            </div>

            {/* Additional Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <MetricCard
                icon={<MousePointerClick size={20} />}
                label="Total Clicks"
                value={data.summary.totalClicks.toLocaleString()}
              />
              <MetricCard
                icon={<Share2 size={20} />}
                label="Total Shares"
                value={data.summary.totalShares.toLocaleString()}
              />
              <MetricCard
                icon={<FileText size={20} />}
                label="Total Posts"
                value={data.summary.totalPosts.toLocaleString()}
              />
            </div>

            {/* Top Performing Posts */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg p-6 mb-8">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <TrendingUp size={24} className="text-green-600" />
                Top Performing Posts
              </h2>
              <div className="space-y-4">
                {data.topPosts.slice(0, 5).map((post, index) => (
                  <div
                    key={post.id}
                    className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                            #{index + 1}
                          </span>
                          {post.hasMedia && (
                            <ImageIcon size={16} className="text-slate-400" />
                          )}
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {new Date(post.postedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-2 mb-2">
                          {post.preview}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="flex items-center gap-1">
                        <Eye size={14} className="text-blue-600" />
                        <span className="text-slate-600 dark:text-slate-400">
                          {post.impressions}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Heart size={14} className="text-red-600" />
                        <span className="text-slate-600 dark:text-slate-400">
                          {post.likes}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <MessageCircle size={14} className="text-green-600" />
                        <span className="text-slate-600 dark:text-slate-400">
                          {post.comments}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Share2 size={14} className="text-purple-600" />
                        <span className="text-slate-600 dark:text-slate-400">
                          {post.shares}
                        </span>
                      </div>
                      <div className="ml-auto">
                        <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                          {post.engagementRate}% engagement
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Performance by Post Type */}
            {data.postTypePerformance.length > 0 && (
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg p-6 mb-8">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
                  Performance by Post Type
                </h2>
                <div className="space-y-4">
                  {data.postTypePerformance.map((type) => (
                    <div
                      key={type.postType}
                      className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-semibold text-slate-900 dark:text-white capitalize">
                          {type.postType}
                        </h3>
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {type.count} posts
                        </span>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Avg Impressions</p>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {type.avgImpressions}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Avg Likes</p>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {type.avgLikes}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Avg Comments</p>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {type.avgComments}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Avg Shares</p>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {type.avgShares}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Engagement Rate</p>
                          <p className="font-semibold text-green-600 dark:text-green-400">
                            {type.avgEngagementRate}%
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Media vs No Media Performance */}
            {data.mediaPerformance.length > 1 && (
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg p-6 mb-8">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
                  Media vs Text-Only Performance
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.mediaPerformance.map((media) => (
                    <div
                      key={media.hasMedia ? 'with-media' : 'no-media'}
                      className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg"
                    >
                      <h3 className="font-semibold text-slate-900 dark:text-white mb-3">
                        {media.hasMedia ? '📸 With Media' : '📝 Text Only'}
                      </h3>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-slate-600 dark:text-slate-400">Posts:</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {media.count}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600 dark:text-slate-400">
                            Avg Impressions:
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {media.avgImpressions}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600 dark:text-slate-400">
                            Engagement Rate:
                          </span>
                          <span className="font-semibold text-green-600 dark:text-green-400">
                            {media.avgEngagementRate}%
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Posts */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Calendar size={24} className="text-blue-600" />
                Recent Posts
              </h2>
              <div className="space-y-3">
                {data.recentPosts.slice(0, 10).map((post) => (
                  <div
                    key={post.id}
                    className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-1 mb-1">
                          {post.preview}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {new Date(post.postedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-xs flex-shrink-0">
                        <div className="text-center">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {post.impressions}
                          </p>
                          <p className="text-slate-500">views</p>
                        </div>
                        <div className="text-center">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {post.likes + post.comments + post.shares}
                          </p>
                          <p className="text-slate-500">engage</p>
                        </div>
                        <div className="text-center">
                          <p className="font-semibold text-green-600 dark:text-green-400">
                            {post.engagementRate}%
                          </p>
                          <p className="text-slate-500">rate</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: 'blue' | 'red' | 'green' | 'purple';
}) {
  const colorClasses = {
    blue: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
    red: 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400',
    green: 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400',
    purple: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400',
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg p-6">
      <div className={`w-12 h-12 rounded-lg flex items-center justify-center mb-4 ${colorClasses[color]}`}>
        {icon}
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">{label}</p>
      <p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg p-4 flex items-center gap-4">
      <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-400">
        {icon}
      </div>
      <div>
        <p className="text-xs text-slate-600 dark:text-slate-400">{label}</p>
        <p className="text-lg font-bold text-slate-900 dark:text-white">{value}</p>
      </div>
    </div>
  );
}
