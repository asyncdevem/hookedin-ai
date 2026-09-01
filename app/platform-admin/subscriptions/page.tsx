'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface User {
  id: string;
  email: string;
  name?: string;
  subscription_tier: string;
  subscription_status: string;
  billing_period: string;
  subscription_start_date?: string;
  subscription_end_date?: string;
  credits_remaining: number;
  credits_total: number;
  scheduling_limit?: number;
  scheduled_posts_count: number;
  is_active: boolean;
}

interface SubscriptionFormData {
  userId: string;
  tier: string;
  billingPeriod: string;
  startDate: string;
  credits: number;
}

export default function SubscriptionManagementPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTier, setFilterTier] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'renew' | 'upgrade'>('create');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<SubscriptionFormData>({
    userId: '',
    tier: 'starter',
    billingPeriod: 'monthly',
    startDate: new Date().toISOString().split('T')[0],
    credits: 150,
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    checkAuth();
    fetchUsers();
  }, []);

  const checkAuth = () => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      router.push('/login');
      return;
    }
    try {
      const userData = JSON.parse(storedUser);
      if (userData.role !== 'admin') {
        router.push('/dashboard');
      }
    } catch {
      router.push('/login');
    }
  };

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/platform-admin/subscriptions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      }
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (mode: 'create' | 'renew' | 'upgrade', user?: User) => {
    setModalMode(mode);
    setSelectedUser(user || null);
    
    if (user) {
      const tierCredits: Record<string, number> = {
        free: 10,
        byok: 999999,
        starter: 150,
        pro: 300,
        business: 750,
      };
      
      setFormData({
        userId: user.id,
        tier: mode === 'upgrade' ? 'pro' : user.subscription_tier,
        billingPeriod: user.billing_period || 'monthly',
        startDate: mode === 'renew' 
          ? (user.subscription_end_date || new Date().toISOString().split('T')[0])
          : new Date().toISOString().split('T')[0],
        credits: tierCredits[mode === 'upgrade' ? 'pro' : user.subscription_tier] || 150,
      });
    } else {
      setFormData({
        userId: '',
        tier: 'starter',
        billingPeriod: 'monthly',
        startDate: new Date().toISOString().split('T')[0],
        credits: 150,
      });
    }
    
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedUser(null);
    setModalMode('create');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/platform-admin/subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...formData,
          action: modalMode,
        }),
      });

      if (res.ok) {
        alert(`Subscription ${modalMode}ed successfully!`);
        handleCloseModal();
        fetchUsers();
      } else {
        const error = await res.json();
        alert(`Error: ${error.error || 'Failed to process subscription'}`);
      }
    } catch (error) {
      console.error('Subscription error:', error);
      alert('Failed to process subscription');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTierChange = (tier: string) => {
    const tierCredits: Record<string, number> = {
      free: 10,
      byok: 999999,
      starter: 150,
      pro: 300,
      business: 750,
    };
    setFormData({ ...formData, tier, credits: tierCredits[tier] || 150 });
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch = 
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.name?.toLowerCase() || '').includes(searchQuery.toLowerCase());
    const matchesTier = filterTier === 'all' || user.subscription_tier === filterTier;
    return matchesSearch && matchesTier;
  });

  const getTierBadgeColor = (tier: string) => {
    const colors: Record<string, string> = {
      free: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
      byok: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
      starter: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      pro: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
      business: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
    };
    return colors[tier] || 'bg-gray-100 text-gray-800';
  };

  const getStatusBadgeColor = (status: string) => {
    const colors: Record<string, string> = {
      active: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      inactive: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
      expired: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
      trial: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-zinc-600 dark:text-zinc-400">Loading subscriptions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
            Subscription Management
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Manage user subscriptions manually (Pre-Stripe)
          </p>
        </div>
        <button
          onClick={() => handleOpenModal('create')}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          + Create Subscription
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search by email or name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
          />
        </div>
        <select
          value={filterTier}
          onChange={(e) => setFilterTier(e.target.value)}
          className="px-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
        >
          <option value="all">All Tiers</option>
          <option value="free">Free</option>
          <option value="byok">BYOK</option>
          <option value="starter">Starter</option>
          <option value="pro">Pro</option>
          <option value="business">Business</option>
        </select>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-white dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Total Users</p>
          <p className="text-2xl font-bold text-zinc-900 dark:text-white">{users.length}</p>
        </div>
        <div className="p-4 bg-white dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Active Paid</p>
          <p className="text-2xl font-bold text-green-600">
            {users.filter((u) => u.subscription_status === 'active' && u.subscription_tier !== 'free').length}
          </p>
        </div>
        <div className="p-4 bg-white dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Free Users</p>
          <p className="text-2xl font-bold text-gray-600 dark:text-gray-400">
            {users.filter((u) => u.subscription_tier === 'free').length}
          </p>
        </div>
        <div className="p-4 bg-white dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Expired/Inactive</p>
          <p className="text-2xl font-bold text-red-600">
            {users.filter((u) => u.subscription_status !== 'active').length}
          </p>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-zinc-50 dark:bg-zinc-700">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-zinc-600 dark:text-zinc-300 uppercase">
                  User
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-zinc-600 dark:text-zinc-300 uppercase">
                  Tier
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-zinc-600 dark:text-zinc-300 uppercase">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-zinc-600 dark:text-zinc-300 uppercase">
                  Period
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-zinc-600 dark:text-zinc-300 uppercase">
                  Credits
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-zinc-600 dark:text-zinc-300 uppercase">
                  Scheduling
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-zinc-600 dark:text-zinc-300 uppercase">
                  End Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-zinc-600 dark:text-zinc-300 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-700/50">
                  <td className="px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-zinc-900 dark:text-white">
                        {user.name || 'N/A'}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{user.email}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getTierBadgeColor(
                        user.subscription_tier
                      )}`}
                    >
                      {user.subscription_tier.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadgeColor(
                        user.subscription_status
                      )}`}
                    >
                      {user.subscription_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-zinc-900 dark:text-white">
                    {user.billing_period || 'monthly'}
                  </td>
                  <td className="px-4 py-3 text-sm text-zinc-900 dark:text-white">
                    {user.credits_remaining} / {user.credits_total}
                  </td>
                  <td className="px-4 py-3 text-sm text-zinc-900 dark:text-white">
                    {user.scheduled_posts_count} / {user.scheduling_limit === 999999 ? '∞' : user.scheduling_limit}
                  </td>
                  <td className="px-4 py-3 text-sm text-zinc-900 dark:text-white">
                    {user.subscription_end_date
                      ? new Date(user.subscription_end_date).toLocaleDateString()
                      : 'N/A'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleOpenModal('renew', user)}
                        className="px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={user.subscription_tier === 'free'}
                      >
                        Renew
                      </button>
                      <button
                        onClick={() => handleOpenModal('upgrade', user)}
                        className="px-2 py-1 text-xs bg-purple-600 text-white rounded hover:bg-purple-700"
                      >
                        Upgrade
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-zinc-800 rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-4">
              {modalMode === 'create' && 'Create Subscription'}
              {modalMode === 'renew' && `Renew Subscription`}
              {modalMode === 'upgrade' && `Upgrade Subscription`}
            </h2>
            
            {selectedUser && (
              <div className="mb-4 p-3 bg-zinc-100 dark:bg-zinc-700 rounded-lg">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">User:</p>
                <p className="text-sm font-medium text-zinc-900 dark:text-white">{selectedUser.email}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {modalMode === 'create' && (
                <div>
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    User ID
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.userId}
                    onChange={(e) => setFormData({ ...formData, userId: e.target.value })}
                    className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white"
                    placeholder="Enter user ID"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Subscription Tier
                </label>
                <select
                  required
                  value={formData.tier}
                  onChange={(e) => handleTierChange(e.target.value)}
                  className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white"
                >
                  <option value="byok">BYOK - $5/mo</option>
                  <option value="starter">Starter - $9/mo</option>
                  <option value="pro">Pro - $19/mo</option>
                  <option value="business">Business - $39/mo</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Billing Period
                </label>
                <select
                  required
                  value={formData.billingPeriod}
                  onChange={(e) => setFormData({ ...formData, billingPeriod: e.target.value })}
                  className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white"
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly (3 months)</option>
                  <option value="biannual">Biannual (6 months)</option>
                  <option value="annual">Annual (12 months)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  required
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Credits to Grant
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={formData.credits}
                  onChange={(e) => setFormData({ ...formData, credits: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white"
                />
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Credits are distributed monthly, not upfront
                </p>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 px-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  disabled={submitting}
                >
                  {submitting ? 'Processing...' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
