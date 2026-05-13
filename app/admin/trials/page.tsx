'use client';

import { useState, useEffect } from 'react';
import { Gift, Clock, XCircle, CheckCircle, Calendar } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface User {
  id: string;
  email: string;
  name: string | null;
  subscriptionTier: string;
  subscriptionStatus: string;
  trialEndsAt: string | null;
  trialGrantedAt: string | null;
  usedCouponCode: string | null;
  createdAt: string;
  trialGranter: {
    name: string | null;
    email: string;
  } | null;
}

export default function TrialsManagementPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [showGrantModal, setShowGrantModal] = useState(false);
  const [duration, setDuration] = useState<'1week' | '1month'>('1month');
  const [tier, setTier] = useState<'starter' | 'pro' | 'business'>('pro');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/trials', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setUsers(data.users);
      } else if (res.status === 403) {
        router.push('/dashboard');
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGrantTrial = async () => {
    if (!selectedUser) return;

    setProcessing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/trials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: selectedUser,
          duration,
          tier,
        }),
      });

      if (res.ok) {
        alert('Trial granted successfully!');
        setShowGrantModal(false);
        setSelectedUser(null);
        fetchUsers();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to grant trial');
      }
    } catch (error) {
      console.error('Error granting trial:', error);
      alert('Failed to grant trial');
    } finally {
      setProcessing(false);
    }
  };

  const handleRevokeTrial = async (userId: string) => {
    if (!confirm('Are you sure you want to revoke this trial? User will be downgraded to free tier.')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/trials?userId=${userId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        alert('Trial revoked successfully');
        fetchUsers();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to revoke trial');
      }
    } catch (error) {
      console.error('Error revoking trial:', error);
      alert('Failed to revoke trial');
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const isTrialActive = (user: User) => {
    return user.trialEndsAt && new Date(user.trialEndsAt) > new Date();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center">
        <div className="loader"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-2">
            Free Trials Management
          </h1>
          <p className="text-[#74739E] dark:text-[#9493b8]">
            Grant and manage free trials for beta users
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 border border-[#74739E]/10">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                <CheckCircle className="text-green-600 dark:text-green-400" size={20} />
              </div>
              <div>
                <div className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
                  {users.filter(u => isTrialActive(u)).length}
                </div>
                <div className="text-sm text-[#74739E] dark:text-[#9493b8]">Active Trials</div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 border border-[#74739E]/10">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center">
                <XCircle className="text-red-600 dark:text-red-400" size={20} />
              </div>
              <div>
                <div className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
                  {users.filter(u => u.trialEndsAt && !isTrialActive(u)).length}
                </div>
                <div className="text-sm text-[#74739E] dark:text-[#9493b8]">Expired Trials</div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 border border-[#74739E]/10">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                <Gift className="text-blue-600 dark:text-blue-400" size={20} />
              </div>
              <div>
                <div className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
                  {users.filter(u => u.usedCouponCode).length}
                </div>
                <div className="text-sm text-[#74739E] dark:text-[#9493b8]">Coupon Users</div>
              </div>
            </div>
          </div>
        </div>

        {/* Users Table */}
        <div className="bg-white dark:bg-[#252540] rounded-xl shadow-lg border border-[#74739E]/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#F8F9FA] dark:bg-[#1a1a2e]">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#2B2B6F] dark:text-white">
                    User
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#2B2B6F] dark:text-white">
                    Tier
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#2B2B6F] dark:text-white">
                    Status
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#2B2B6F] dark:text-white">
                    Trial Ends
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#2B2B6F] dark:text-white">
                    Granted By
                  </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-[#2B2B6F] dark:text-white">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#74739E]/10">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-colors">
                    <td className="px-6 py-4">
                      <div>
                        <div className="font-medium text-[#2B2B6F] dark:text-white">
                          {user.name || 'No name'}
                        </div>
                        <div className="text-sm text-[#74739E] dark:text-[#9493b8]">
                          {user.email}
                        </div>
                        {user.usedCouponCode && (
                          <div className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                            Coupon: {user.usedCouponCode}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`
                        px-3 py-1 rounded-full text-xs font-medium
                        ${user.subscriptionTier === 'free' ? 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300' : ''}
                        ${user.subscriptionTier === 'starter' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' : ''}
                        ${user.subscriptionTier === 'pro' ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300' : ''}
                        ${user.subscriptionTier === 'business' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' : ''}
                      `}>
                        {user.subscriptionTier}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`
                        px-3 py-1 rounded-full text-xs font-medium
                        ${user.subscriptionStatus === 'trial' && isTrialActive(user) ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' : ''}
                        ${user.subscriptionStatus === 'trial' && !isTrialActive(user) ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300' : ''}
                        ${user.subscriptionStatus === 'active' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' : ''}
                        ${user.subscriptionStatus === 'inactive' ? 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300' : ''}
                      `}>
                        {user.subscriptionStatus}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-[#74739E] dark:text-[#9493b8]">
                      {formatDate(user.trialEndsAt)}
                    </td>
                    <td className="px-6 py-4 text-sm text-[#74739E] dark:text-[#9493b8]">
                      {user.trialGranter?.name || user.trialGranter?.email || 'N/A'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        {!isTrialActive(user) && user.subscriptionStatus !== 'active' && (
                          <button
                            onClick={() => {
                              setSelectedUser(user.id);
                              setShowGrantModal(true);
                            }}
                            className="px-3 py-1 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all text-sm"
                          >
                            Grant Trial
                          </button>
                        )}
                        {isTrialActive(user) && (
                          <button
                            onClick={() => handleRevokeTrial(user.id)}
                            className="px-3 py-1 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all text-sm"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Grant Trial Modal */}
        {showGrantModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#252540] rounded-xl shadow-2xl max-w-md w-full border border-[#74739E]/20">
              <div className="p-6">
                <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-4">
                  Grant Free Trial
                </h3>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                      Duration
                    </label>
                    <select
                      value={duration}
                      onChange={(e) => setDuration(e.target.value as any)}
                      className="w-full px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                    >
                      <option value="1week">1 Week</option>
                      <option value="1month">1 Month</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                      Tier
                    </label>
                    <select
                      value={tier}
                      onChange={(e) => setTier(e.target.value as any)}
                      className="w-full px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                    >
                      <option value="starter">Starter ($19/mo)</option>
                      <option value="pro">Pro ($49/mo)</option>
                      <option value="business">Business ($99/mo)</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => {
                      setShowGrantModal(false);
                      setSelectedUser(null);
                    }}
                    disabled={processing}
                    className="flex-1 px-4 py-2 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleGrantTrial}
                    disabled={processing}
                    className="flex-1 px-4 py-2 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all disabled:opacity-50"
                  >
                    {processing ? 'Granting...' : 'Grant Trial'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
