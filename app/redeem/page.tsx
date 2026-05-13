'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Ticket, Check, AlertCircle } from 'lucide-react';

export default function RedeemCouponPage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [code, setCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login?returnTo=/redeem');
    } else {
      setIsAuthenticated(true);
    }
  }, [router]);

  const handleRedeem = async () => {
    if (!code.trim()) {
      setMessage({ type: 'error', text: 'Please enter a coupon code' });
      return;
    }

    setRedeeming(true);
    setMessage(null);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/coupons/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ code: code.trim() }),
      });

      const data = await res.json();

      if (res.ok) {
        setMessage({ type: 'success', text: data.message });
        setCode('');
        
        // Update user in localStorage
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          user.subscriptionTier = data.subscription.tier;
          user.subscriptionStatus = data.subscription.status;
          user.isPaid = true;
          localStorage.setItem('user', JSON.stringify(user));
        }

        // Redirect to dashboard after 3 seconds
        setTimeout(() => {
          router.push('/dashboard');
        }, 3000);
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to redeem coupon' });
      }
    } catch (error) {
      console.error('Error redeeming coupon:', error);
      setMessage({ type: 'error', text: 'Failed to redeem coupon. Please try again.' });
    } finally {
      setRedeeming(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center">
        <div className="loader"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      {/* Navigation */}
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/" className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
            HookedIn
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
              Dashboard
            </Link>
            <Link href="/subscription" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
              Subscription
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-md mx-auto px-6 py-12">
        <div className="bg-white dark:bg-[#252540] rounded-xl shadow-lg border border-[#74739E]/10 p-8">
          {/* Icon */}
          <div className="w-16 h-16 bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] rounded-full flex items-center justify-center mx-auto mb-6">
            <Ticket className="text-white" size={32} />
          </div>

          {/* Title */}
          <h1 className="text-2xl font-bold text-[#2B2B6F] dark:text-white text-center mb-2">
            Redeem Coupon Code
          </h1>
          <p className="text-[#74739E] dark:text-[#9493b8] text-center mb-8">
            Enter your coupon code to unlock premium features
          </p>

          {/* Coupon Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              Coupon Code
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="BETA2024"
              disabled={redeeming}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] text-center text-lg font-mono tracking-wider disabled:opacity-50"
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !redeeming) {
                  handleRedeem();
                }
              }}
            />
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

          {/* Redeem Button */}
          <button
            onClick={handleRedeem}
            disabled={redeeming || !code.trim()}
            className="w-full px-4 py-3 bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white rounded-lg hover:shadow-lg transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {redeeming ? (
              <>
                <div className="loader" style={{ width: '20px', height: '20px', borderWidth: '2px' }}></div>
                <span>Redeeming...</span>
              </>
            ) : (
              'Redeem Coupon'
            )}
          </button>

          {/* Info */}
          <div className="mt-8 pt-6 border-t border-[#74739E]/10">
            <h3 className="text-sm font-semibold text-[#2B2B6F] dark:text-white mb-3">
              How it works:
            </h3>
            <ul className="space-y-2 text-sm text-[#74739E] dark:text-[#9493b8]">
              <li className="flex items-start gap-2">
                <Check size={16} className="text-[#22AEAF] flex-shrink-0 mt-0.5" />
                <span>Enter your coupon code above</span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={16} className="text-[#22AEAF] flex-shrink-0 mt-0.5" />
                <span>Get instant access to premium features</span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={16} className="text-[#22AEAF] flex-shrink-0 mt-0.5" />
                <span>No payment required during beta</span>
              </li>
            </ul>
          </div>

          {/* Links */}
          <div className="mt-6 text-center">
            <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
              Don't have a coupon?{' '}
              <Link href="/upgrade" className="text-[#22AEAF] hover:underline">
                View pricing plans
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
