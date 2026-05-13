'use client';

import { useState, useEffect } from 'react';
import { DollarSign, Save, RotateCcw, AlertCircle, Check } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface PricingItem {
  id?: string;
  tier: string;
  price: number;
  credits: number;
  isDefault?: boolean;
  updatedAt?: string;
}

export default function PricingManagementPage() {
  const router = useRouter();
  const [pricing, setPricing] = useState<PricingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchPricing();
  }, []);

  const fetchPricing = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/pricing', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setPricing(data.pricing);
      } else if (res.status === 403) {
        router.push('/dashboard');
      }
    } catch (error) {
      console.error('Error fetching pricing:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePriceChange = (tier: string, value: string) => {
    const numValue = parseFloat(value) || 0;
    setPricing(prev => prev.map(p => 
      p.tier === tier ? { ...p, price: numValue } : p
    ));
  };

  const handleCreditsChange = (tier: string, value: string) => {
    const numValue = parseInt(value) || 0;
    setPricing(prev => prev.map(p => 
      p.tier === tier ? { ...p, credits: numValue } : p
    ));
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/pricing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ pricing }),
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'Pricing updated successfully!' });
        fetchPricing();
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.error || 'Failed to update pricing' });
      }
    } catch (error) {
      console.error('Error saving pricing:', error);
      setMessage({ type: 'error', text: 'Failed to update pricing' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!confirm('Are you sure you want to reset pricing to defaults? This will affect all users.')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/pricing', {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'Pricing reset to defaults' });
        fetchPricing();
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.error || 'Failed to reset pricing' });
      }
    } catch (error) {
      console.error('Error resetting pricing:', error);
      setMessage({ type: 'error', text: 'Failed to reset pricing' });
    }
  };

  const getTierName = (tier: string) => {
    switch (tier) {
      case 'free': return 'Free';
      case 'starter': return 'Starter';
      case 'pro': return 'Pro';
      case 'business': return 'Business';
      default: return tier;
    }
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'free': return 'from-gray-500 to-gray-600';
      case 'starter': return 'from-blue-500 to-blue-600';
      case 'pro': return 'from-purple-500 to-purple-600';
      case 'business': return 'from-green-500 to-green-600';
      default: return 'from-gray-500 to-gray-600';
    }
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
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-2">
              Pricing Management
            </h1>
            <p className="text-[#74739E] dark:text-[#9493b8]">
              Adjust pricing and credits for all subscription tiers
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleReset}
              disabled={saving}
              className="px-4 py-2 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <RotateCcw size={20} />
              Reset to Defaults
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <div className="loader" style={{ width: '20px', height: '20px', borderWidth: '2px' }}></div>
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save size={20} />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Message */}
        {message && (
          <div className={`
            mb-6 p-4 rounded-lg flex items-start gap-3
            ${message.type === 'success' ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' : ''}
            ${message.type === 'error' ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800' : ''}
          `}>
            {message.type === 'success' ? (
              <Check className="text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" size={20} />
            ) : (
              <AlertCircle className="text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" size={20} />
            )}
            <p className={`text-sm ${
              message.type === 'success' ? 'text-green-800 dark:text-green-300' : 'text-red-800 dark:text-red-300'
            }`}>
              {message.text}
            </p>
          </div>
        )}

        {/* Warning */}
        <div className="mb-6 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" size={20} />
            <div>
              <p className="text-sm text-yellow-800 dark:text-yellow-300 font-medium mb-1">
                Important: Pricing changes affect all users
              </p>
              <p className="text-xs text-yellow-700 dark:text-yellow-400">
                • Changes apply immediately to new signups and renewals<br />
                • Existing subscriptions continue at their original price until renewal<br />
                • Free tier pricing cannot be changed (always $0)<br />
                • Plan structure (features, limits) remains the same
              </p>
            </div>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {pricing.map((item) => (
            <div
              key={item.tier}
              className="bg-white dark:bg-[#252540] rounded-xl shadow-lg border border-[#74739E]/10 overflow-hidden"
            >
              {/* Header */}
              <div className={`bg-gradient-to-r ${getTierColor(item.tier)} p-6 text-white`}>
                <div className="flex items-center gap-2 mb-2">
                  <DollarSign size={24} />
                  <h3 className="text-xl font-bold">{getTierName(item.tier)}</h3>
                </div>
                {item.isDefault && (
                  <span className="text-xs bg-white/20 px-2 py-1 rounded">Default</span>
                )}
              </div>

              {/* Content */}
              <div className="p-6 space-y-4">
                {/* Price Input */}
                <div>
                  <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                    Monthly Price (USD)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#74739E] dark:text-[#9493b8]">
                      $
                    </span>
                    <input
                      type="number"
                      value={item.price}
                      onChange={(e) => handlePriceChange(item.tier, e.target.value)}
                      disabled={item.tier === 'free'}
                      min="0"
                      step="1"
                      className="w-full pl-8 pr-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                  </div>
                  {item.tier === 'free' && (
                    <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                      Free tier price cannot be changed
                    </p>
                  )}
                </div>

                {/* Credits Input */}
                <div>
                  <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                    Credits per Month
                  </label>
                  <input
                    type="number"
                    value={item.credits}
                    onChange={(e) => handleCreditsChange(item.tier, e.target.value)}
                    min="0"
                    step="10"
                    className="w-full px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                  />
                  <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                    {item.tier === 'free' ? 'One-time credits' : 'Monthly recurring'}
                  </p>
                </div>

                {/* Info */}
                <div className="pt-4 border-t border-[#74739E]/10">
                  <div className="text-xs text-[#74739E] dark:text-[#9493b8] space-y-1">
                    <div className="flex justify-between">
                      <span>Price per credit:</span>
                      <span className="font-medium">
                        {item.credits > 0 ? `$${(item.price / item.credits).toFixed(3)}` : 'N/A'}
                      </span>
                    </div>
                    {item.updatedAt && (
                      <div className="flex justify-between">
                        <span>Last updated:</span>
                        <span className="font-medium">
                          {new Date(item.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Info Section */}
        <div className="mt-8 bg-white dark:bg-[#252540] rounded-xl p-6 border border-[#74739E]/10">
          <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-4">
            Pricing Guidelines
          </h3>
          <div className="grid md:grid-cols-2 gap-6 text-sm text-[#74739E] dark:text-[#9493b8]">
            <div>
              <h4 className="font-medium text-[#2B2B6F] dark:text-white mb-2">Best Practices</h4>
              <ul className="space-y-1 list-disc list-inside">
                <li>Keep pricing competitive with market rates</li>
                <li>Maintain clear value progression between tiers</li>
                <li>Consider price per credit ratio</li>
                <li>Test pricing changes with small user groups first</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-[#2B2B6F] dark:text-white mb-2">What Stays the Same</h4>
              <ul className="space-y-1 list-disc list-inside">
                <li>Plan features and capabilities</li>
                <li>Scheduling limits (10 for Starter, unlimited for Pro/Business)</li>
                <li>Credit rollover limits (50/150/300)</li>
                <li>Access to analytics, API, and other features</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
