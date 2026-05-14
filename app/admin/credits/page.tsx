'use client';

import { useState, useEffect } from 'react';
import { Coins, Plus, Search, ChevronDown } from 'lucide-react';

interface CreditUser {
  id: string;
  email: string;
  name: string | null;
  creditsRemaining: number;
  creditsTotal: number;
  creditsResetDate: string | null;
  subscriptionTier: string;
}

export default function CreditsManagementPage() {
  const [users, setUsers] = useState<CreditUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<CreditUser | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [amount, setAmount] = useState(10);
  const [reason, setReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/users', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddCredits = async () => {
    if (!selectedUser) return;

    setProcessing(true);
    setMessage(null);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/credits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: selectedUser.id,
          amount,
          reason,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setMessage({ type: 'success', text: `Added ${amount} credits to ${selectedUser.email}` });
        setShowAddModal(false);
        setSelectedUser(null);
        setAmount(10);
        setReason('');
        fetchUsers();
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.error || 'Failed to add credits' });
      }
    } catch (error) {
      console.error('Error adding credits:', error);
      setMessage({ type: 'error', text: 'Failed to add credits' });
    } finally {
      setProcessing(false);
    }
  };

  const filteredUsers = users.filter(u => {
    const query = search.toLowerCase();
    return (
      u.email.toLowerCase().includes(query) ||
      (u.name && u.name.toLowerCase().includes(query))
    );
  });

  const tierColors: Record<string, string> = {
    free: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300',
    starter: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300',
    pro: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300',
    business: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="loader"></div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white mb-2">
            Credits Management
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Manage user credits, view balances, and add credits manually
          </p>
        </div>
      </div>

      {/* Message */}
      {message && (
        <div className={`mb-6 p-4 rounded-lg ${
          message.type === 'success'
            ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300'
            : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
        }`}>
          {message.text}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-white dark:bg-zinc-800 rounded-xl p-6 border border-zinc-200 dark:border-zinc-700">
          <div className="text-sm text-zinc-500 dark:text-zinc-400 mb-1">Total Credits Active</div>
          <div className="text-3xl font-bold text-zinc-900 dark:text-white">
            {users.reduce((sum, u) => sum + (u.creditsRemaining || 0), 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-white dark:bg-zinc-800 rounded-xl p-6 border border-zinc-200 dark:border-zinc-700">
          <div className="text-sm text-zinc-500 dark:text-zinc-400 mb-1">Users With Credits</div>
          <div className="text-3xl font-bold text-zinc-900 dark:text-white">
            {users.filter(u => (u.creditsRemaining || 0) > 0).length}
          </div>
        </div>
        <div className="bg-white dark:bg-zinc-800 rounded-xl p-6 border border-zinc-200 dark:border-zinc-700">
          <div className="text-sm text-zinc-500 dark:text-zinc-400 mb-1">Avg Credits / User</div>
          <div className="text-3xl font-bold text-zinc-900 dark:text-white">
            {users.length > 0 
              ? Math.round(users.reduce((sum, u) => sum + (u.creditsRemaining || 0), 0) / users.length)
              : 0}
          </div>
        </div>
      </div>

      {/* Search and Table */}
      <div className="bg-white dark:bg-zinc-800 rounded-xl shadow-lg border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        {/* Search Bar */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-700">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-400" size={18} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by email or name..."
              className="w-full pl-10 pr-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-zinc-50 dark:bg-zinc-900">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-zinc-900 dark:text-white">User</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-zinc-900 dark:text-white">Tier</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-zinc-900 dark:text-white">Remaining</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-zinc-900 dark:text-white">Total Allocated</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-zinc-900 dark:text-white">Reset Date</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-zinc-900 dark:text-white">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-700/50 transition-colors">
                  <td className="px-6 py-4">
                    <div>
                      <div className="font-medium text-zinc-900 dark:text-white">
                        {user.name || 'No name'}
                      </div>
                      <div className="text-sm text-zinc-500 dark:text-zinc-400">{user.email}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${tierColors[user.subscriptionTier] || ''}`}>
                      {user.subscriptionTier}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className={`font-semibold ${
                      (user.creditsRemaining || 0) > 0
                        ? 'text-zinc-900 dark:text-white'
                        : 'text-zinc-400 dark:text-zinc-500'
                    }`}>
                      {user.creditsRemaining || 0}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right text-sm text-zinc-500 dark:text-zinc-400">
                    {user.creditsTotal || 0}
                  </td>
                  <td className="px-6 py-4 text-sm text-zinc-500 dark:text-zinc-400">
                    {user.creditsResetDate
                      ? new Date(user.creditsResetDate).toLocaleDateString()
                      : 'N/A'}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <button
                      onClick={() => {
                        setSelectedUser(user);
                        setShowAddModal(true);
                      }}
                      className="px-3 py-1 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all text-sm flex items-center gap-1 mx-auto"
                    >
                      <Plus size={14} />
                      Add Credits
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="text-center py-12">
            <Coins className="mx-auto mb-3 text-zinc-400 dark:text-zinc-500" size={48} />
            <p className="text-zinc-500 dark:text-zinc-400">
              {search ? 'No users match your search' : 'No users found'}
            </p>
          </div>
        )}
      </div>

      {/* Add Credits Modal */}
      {showAddModal && selectedUser && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-800 rounded-xl shadow-2xl max-w-md w-full border border-zinc-200 dark:border-zinc-700">
            <div className="p-6">
              <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-4">
                Add Credits to User
              </h3>

              <div className="mb-4 p-3 bg-zinc-50 dark:bg-zinc-900 rounded-lg">
                <p className="text-sm text-zinc-900 dark:text-white font-medium">
                  {selectedUser.name || selectedUser.email}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {selectedUser.email} • {selectedUser.subscriptionTier} tier
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Current balance: <span className="font-semibold">{selectedUser.creditsRemaining || 0}</span> credits
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-900 dark:text-white mb-2">
                    Amount *
                  </label>
                  <div className="flex gap-2">
                    {[5, 10, 50, 100].map((val) => (
                      <button
                        key={val}
                        onClick={() => setAmount(val)}
                        className={`px-3 py-1 rounded-lg text-sm transition-all ${
                          amount === val
                            ? 'bg-[#22AEAF] text-white'
                            : 'border border-zinc-300 dark:border-zinc-600 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700'
                        }`}
                      >
                        +{val}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(parseInt(e.target.value) || 0)}
                    min="1"
                    className="w-full mt-2 px-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-900 dark:text-white mb-2">
                    Reason *
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Customer support, refund, promotion"
                    className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setSelectedUser(null);
                    setAmount(10);
                    setReason('');
                  }}
                  disabled={processing}
                  className="flex-1 px-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddCredits}
                  disabled={processing || !reason.trim()}
                  className="flex-1 px-4 py-2 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all disabled:opacity-50"
                >
                  {processing ? 'Adding...' : `Add ${amount} Credits`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
