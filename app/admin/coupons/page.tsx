'use client';

import { useState, useEffect } from 'react';
import { Ticket, Plus, Eye, EyeOff, Trash2, Copy, Check } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  tier: string;
  durationMonths: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
  creator: {
    name: string | null;
    email: string;
  };
  usages: Array<{
    user: {
      email: string;
      name: string | null;
    };
    usedAt: string;
  }>;
}

export default function CouponsManagementPage() {
  const router = useRouter();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  
  // Form state
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [tier, setTier] = useState<'starter' | 'pro' | 'business'>('pro');
  const [durationMonths, setDurationMonths] = useState(1);
  const [maxUses, setMaxUses] = useState<number | ''>('');
  const [expiresAt, setExpiresAt] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchCoupons();
  }, []);

  const fetchCoupons = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/coupons', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setCoupons(data.coupons);
      } else if (res.status === 403) {
        router.push('/dashboard');
      }
    } catch (error) {
      console.error('Error fetching coupons:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCoupon = async () => {
    if (!code.trim()) {
      alert('Coupon code is required');
      return;
    }

    setProcessing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          code: code.trim(),
          description: description.trim() || null,
          tier,
          durationMonths,
          maxUses: maxUses === '' ? null : maxUses,
          expiresAt: expiresAt || null,
        }),
      });

      if (res.ok) {
        alert('Coupon created successfully!');
        setShowCreateModal(false);
        resetForm();
        fetchCoupons();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to create coupon');
      }
    } catch (error) {
      console.error('Error creating coupon:', error);
      alert('Failed to create coupon');
    } finally {
      setProcessing(false);
    }
  };

  const handleToggleActive = async (couponId: string, isActive: boolean) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/coupons/${couponId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !isActive }),
      });

      if (res.ok) {
        fetchCoupons();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to update coupon');
      }
    } catch (error) {
      console.error('Error updating coupon:', error);
      alert('Failed to update coupon');
    }
  };

  const handleDeleteCoupon = async (couponId: string) => {
    if (!confirm('Are you sure you want to delete this coupon? This action cannot be undone.')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/coupons/${couponId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        alert('Coupon deleted successfully');
        fetchCoupons();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete coupon');
      }
    } catch (error) {
      console.error('Error deleting coupon:', error);
      alert('Failed to delete coupon');
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const resetForm = () => {
    setCode('');
    setDescription('');
    setTier('pro');
    setDurationMonths(1);
    setMaxUses('');
    setExpiresAt('');
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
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
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-2">
              Coupon Codes
            </h1>
            <p className="text-[#74739E] dark:text-[#9493b8]">
              Create and manage coupon codes for beta access
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg flex items-center gap-2"
          >
            <Plus size={20} />
            Create Coupon
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 border border-[#74739E]/10">
            <div className="text-2xl font-bold text-[#2B2B6F] dark:text-white mb-1">
              {coupons.length}
            </div>
            <div className="text-sm text-[#74739E] dark:text-[#9493b8]">Total Coupons</div>
          </div>

          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 border border-[#74739E]/10">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400 mb-1">
              {coupons.filter(c => c.isActive).length}
            </div>
            <div className="text-sm text-[#74739E] dark:text-[#9493b8]">Active</div>
          </div>

          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 border border-[#74739E]/10">
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mb-1">
              {coupons.reduce((sum, c) => sum + c.usedCount, 0)}
            </div>
            <div className="text-sm text-[#74739E] dark:text-[#9493b8]">Total Uses</div>
          </div>

          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 border border-[#74739E]/10">
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400 mb-1">
              {coupons.filter(c => c.expiresAt && new Date(c.expiresAt) < new Date()).length}
            </div>
            <div className="text-sm text-[#74739E] dark:text-[#9493b8]">Expired</div>
          </div>
        </div>

        {/* Coupons Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {coupons.map((coupon) => (
            <div
              key={coupon.id}
              className="bg-white dark:bg-[#252540] rounded-xl p-6 border border-[#74739E]/10 hover:shadow-lg transition-all"
            >
              {/* Code and Status */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <code className="text-lg font-bold text-[#22AEAF] bg-[#22AEAF]/10 px-3 py-1 rounded">
                      {coupon.code}
                    </code>
                    <button
                      onClick={() => handleCopyCode(coupon.code)}
                      className="p-1 hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] rounded transition-all"
                      title="Copy code"
                    >
                      {copiedCode === coupon.code ? (
                        <Check size={16} className="text-green-600" />
                      ) : (
                        <Copy size={16} className="text-[#74739E]" />
                      )}
                    </button>
                  </div>
                  {coupon.description && (
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                      {coupon.description}
                    </p>
                  )}
                </div>
              </div>

              {/* Details */}
              <div className="space-y-2 mb-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#74739E] dark:text-[#9493b8]">Tier:</span>
                  <span className={`
                    px-2 py-1 rounded text-xs font-medium
                    ${coupon.tier === 'starter' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' : ''}
                    ${coupon.tier === 'pro' ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300' : ''}
                    ${coupon.tier === 'business' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' : ''}
                  `}>
                    {coupon.tier}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#74739E] dark:text-[#9493b8]">Duration:</span>
                  <span className="text-[#2B2B6F] dark:text-white font-medium">
                    {coupon.durationMonths} month{coupon.durationMonths > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#74739E] dark:text-[#9493b8]">Uses:</span>
                  <span className="text-[#2B2B6F] dark:text-white font-medium">
                    {coupon.usedCount} / {coupon.maxUses || '∞'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#74739E] dark:text-[#9493b8]">Expires:</span>
                  <span className="text-[#2B2B6F] dark:text-white font-medium">
                    {formatDate(coupon.expiresAt)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#74739E] dark:text-[#9493b8]">Status:</span>
                  <span className={`
                    px-2 py-1 rounded text-xs font-medium
                    ${coupon.isActive ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'}
                  `}>
                    {coupon.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-4 border-t border-[#74739E]/10">
                <button
                  onClick={() => handleToggleActive(coupon.id, coupon.isActive)}
                  className="flex-1 px-3 py-2 border border-[#74739E]/30 rounded-lg text-sm text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all flex items-center justify-center gap-2"
                >
                  {coupon.isActive ? <EyeOff size={16} /> : <Eye size={16} />}
                  {coupon.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  onClick={() => handleDeleteCoupon(coupon.id)}
                  className="px-3 py-2 border border-red-300 dark:border-red-800 rounded-lg text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              {/* Usage Info */}
              {coupon.usages.length > 0 && (
                <div className="mt-4 pt-4 border-t border-[#74739E]/10">
                  <div className="text-xs text-[#74739E] dark:text-[#9493b8] mb-2">
                    Recent uses:
                  </div>
                  <div className="space-y-1">
                    {coupon.usages.slice(0, 3).map((usage, idx) => (
                      <div key={idx} className="text-xs text-[#2B2B6F] dark:text-white">
                        {usage.user.email}
                      </div>
                    ))}
                    {coupon.usages.length > 3 && (
                      <div className="text-xs text-[#74739E] dark:text-[#9493b8]">
                        +{coupon.usages.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {coupons.length === 0 && (
          <div className="text-center py-12">
            <Ticket className="mx-auto mb-3 text-[#74739E] dark:text-[#9493b8]" size={48} />
            <p className="text-[#74739E] dark:text-[#9493b8]">
              No coupons created yet. Create your first coupon to get started!
            </p>
          </div>
        )}

        {/* Create Coupon Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#252540] rounded-xl shadow-2xl max-w-md w-full border border-[#74739E]/20 max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-4">
                  Create Coupon Code
                </h3>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                      Coupon Code *
                    </label>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder="BETA2024"
                      className="w-full px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                      Description
                    </label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Beta tester access"
                      rows={2}
                      className="w-full px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                      Tier *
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

                  <div>
                    <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                      Duration (months) *
                    </label>
                    <input
                      type="number"
                      value={durationMonths}
                      onChange={(e) => setDurationMonths(parseInt(e.target.value) || 1)}
                      min="1"
                      max="12"
                      className="w-full px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                      Max Uses (leave empty for unlimited)
                    </label>
                    <input
                      type="number"
                      value={maxUses}
                      onChange={(e) => setMaxUses(e.target.value === '' ? '' : parseInt(e.target.value))}
                      min="1"
                      placeholder="Unlimited"
                      className="w-full px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                      Expires At (optional)
                    </label>
                    <input
                      type="date"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                    />
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => {
                      setShowCreateModal(false);
                      resetForm();
                    }}
                    disabled={processing}
                    className="flex-1 px-4 py-2 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleCreateCoupon}
                    disabled={processing}
                    className="flex-1 px-4 py-2 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all disabled:opacity-50"
                  >
                    {processing ? 'Creating...' : 'Create Coupon'}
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
