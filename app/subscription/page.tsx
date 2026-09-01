'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  CreditCard, 
  Calendar, 
  TrendingUp, 
  AlertCircle, 
  CheckCircle,
  XCircle,
  ArrowRight,
  RefreshCw,
  Download,
  Zap
} from 'lucide-react';
import { PRICING_PLANS, getPlanById, type SubscriptionTier } from '@/config/pricing';

interface User {
  id: string;
  email: string;
  name: string;
  subscriptionTier: SubscriptionTier;
  subscriptionStatus: string;
  creditsRemaining?: number;
  creditsTotal?: number;
  creditsResetDate?: string;
  subscriptionStartDate?: string;
  subscriptionEndDate?: string;
}

export default function SubscriptionPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [canceling, setCanceling] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    fetchUserData(token);
  }, [router]);

  const fetchUserData = async (token: string) => {
    try {
      const res = await fetch('/api/user/subscription', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('Failed to fetch subscription data');

      const data = await res.json();
      setUser(data.user);
    } catch (error) {
      console.error('Error fetching subscription:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelSubscription = async () => {
    setCanceling(true);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/user/subscription', {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('Failed to cancel subscription');

      // Refresh user data
      await fetchUserData(token!);
      setShowCancelConfirm(false);
      alert('Subscription canceled successfully. You will have access until the end of your billing period.');
    } catch (error) {
      console.error('Error canceling subscription:', error);
      alert('Failed to cancel subscription. Please try again or contact support.');
    } finally {
      setCanceling(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-[#74739E] dark:text-[#9493b8]">Loading subscription...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto mb-4 text-red-500" size={48} />
          <p className="text-[#74739E] dark:text-[#9493b8]">Failed to load subscription data</p>
        </div>
      </div>
    );
  }

  const currentPlan = getPlanById(user.subscriptionTier);
  const creditsUsed = (user.creditsTotal || 0) - (user.creditsRemaining || 0);
  const creditsPercent = user.creditsTotal ? (creditsUsed / user.creditsTotal) * 100 : 0;

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const daysUntilReset = user.creditsResetDate 
    ? Math.ceil((new Date(user.creditsResetDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : 0;

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      {/* Navigation */}
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
              HookedIn
            </Link>
            <span className="text-[#74739E] dark:text-[#9493b8]">|</span>
            <h2 className="text-lg text-[#74739E] dark:text-[#9493b8]">Manage Subscription</h2>
          </div>
          <Link 
            href="/dashboard" 
            className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors"
          >
            Back to Dashboard
          </Link>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-12">
        {/* Current Plan Overview */}
        <div className="bg-white dark:bg-[#252540] rounded-xl shadow-lg p-8 mb-8">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-2">
                {currentPlan?.displayName || 'Unknown Plan'}
              </h1>
              <p className="text-[#74739E] dark:text-[#9493b8]">
                {currentPlan?.description}
              </p>
            </div>
            <div className="text-right">
              <div className="text-4xl font-bold text-[#2B2B6F] dark:text-white">
                ${currentPlan?.monthlyPrice}
                <span className="text-xl text-[#74739E] dark:text-[#9493b8]">/mo</span>
              </div>
              {user.subscriptionStatus === 'active' && (
                <div className="flex items-center gap-2 text-green-500 mt-2">
                  <CheckCircle size={16} />
                  <span className="text-sm font-medium">Active</span>
                </div>
              )}
              {user.subscriptionStatus === 'canceled' && (
                <div className="flex items-center gap-2 text-yellow-500 mt-2">
                  <AlertCircle size={16} />
                  <span className="text-sm font-medium">Canceled</span>
                </div>
              )}
            </div>
          </div>

          {/* Credits Usage */}
          {user.subscriptionTier !== 'free' && (
            <div className="bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg p-6 mb-6">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Zap className="text-[#22AEAF]" size={20} />
                  <h3 className="font-semibold text-[#2B2B6F] dark:text-white">
                    AI Credits
                  </h3>
                </div>
                <span className="text-sm text-[#74739E] dark:text-[#9493b8]">
                  Resets in {daysUntilReset} days
                </span>
              </div>
              
              <div className="mb-3">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-[#74739E] dark:text-[#9493b8]">
                    {user.creditsRemaining || 0} of {user.creditsTotal || 0} remaining
                  </span>
                  <span className="text-[#2B2B6F] dark:text-white font-medium">
                    {Math.round(creditsPercent)}% used
                  </span>
                </div>
                <div className="w-full bg-[#74739E]/20 rounded-full h-3">
                  <div 
                    className={`h-3 rounded-full transition-all ${
                      creditsPercent > 80 ? 'bg-red-500' : 
                      creditsPercent > 50 ? 'bg-yellow-500' : 
                      'bg-green-500'
                    }`}
                    style={{ width: `${creditsPercent}%` }}
                  />
                </div>
              </div>

              {creditsPercent > 80 && (
                <div className="flex items-start gap-2 text-sm text-yellow-700 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 p-3 rounded-lg">
                  <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                  <span>
                    You're running low on credits. Consider upgrading to a higher plan for more credits.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Subscription Details */}
          <div className="grid md:grid-cols-3 gap-6">
            <div className="flex items-start gap-3">
              <Calendar className="text-[#22AEAF] mt-1" size={20} />
              <div>
                <div className="text-sm text-[#74739E] dark:text-[#9493b8] mb-1">
                  Started
                </div>
                <div className="font-medium text-[#2B2B6F] dark:text-white">
                  {formatDate(user.subscriptionStartDate)}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <RefreshCw className="text-[#22AEAF] mt-1" size={20} />
              <div>
                <div className="text-sm text-[#74739E] dark:text-[#9493b8] mb-1">
                  Next Billing
                </div>
                <div className="font-medium text-[#2B2B6F] dark:text-white">
                  {user.subscriptionStatus === 'canceled' 
                    ? 'N/A' 
                    : formatDate(user.creditsResetDate)}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CreditCard className="text-[#22AEAF] mt-1" size={20} />
              <div>
                <div className="text-sm text-[#74739E] dark:text-[#9493b8] mb-1">
                  Payment Method
                </div>
                <div className="font-medium text-[#2B2B6F] dark:text-white">
                  Manual Payment
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Available Plans */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-[#2B2B6F] dark:text-white mb-6">
            Available Plans
          </h2>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PRICING_PLANS.map((plan) => {
              const isCurrent = plan.id === user.subscriptionTier;
              const isUpgrade = PRICING_PLANS.findIndex(p => p.id === user.subscriptionTier) < 
                               PRICING_PLANS.findIndex(p => p.id === plan.id);

              return (
                <div
                  key={plan.id}
                  className={`
                    bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg border-2 transition-all
                    ${isCurrent 
                      ? 'border-[#22AEAF] ring-2 ring-[#22AEAF]/20' 
                      : 'border-[#74739E]/10 hover:border-[#22AEAF]/50'
                    }
                    ${plan.popular ? 'relative' : ''}
                  `}
                >
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                      <span className="bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white px-3 py-1 rounded-full text-xs font-bold">
                        {plan.badge}
                      </span>
                    </div>
                  )}

                  {isCurrent && (
                    <div className="absolute -top-3 right-4">
                      <span className="bg-[#22AEAF] text-white px-3 py-1 rounded-full text-xs font-bold">
                        CURRENT
                      </span>
                    </div>
                  )}

                  <div className="mb-4">
                    <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-2">
                      {plan.name}
                    </h3>
                    <div className="text-3xl font-bold text-[#2B2B6F] dark:text-white">
                      ${plan.monthlyPrice}
                      <span className="text-sm text-[#74739E] dark:text-[#9493b8]">/mo</span>
                    </div>
                  </div>

                  <div className="mb-6">
                    <div className="text-sm text-[#74739E] dark:text-[#9493b8] mb-2">
                      {plan.monthlyCredits === 'unlimited' ? 'Unlimited' : plan.monthlyCredits} credits/month
                    </div>
                    <div className="text-xs text-[#74739E] dark:text-[#9493b8]">
                      {plan.description}
                    </div>
                  </div>

                  {!isCurrent && (
                    <Link
                      href={isUpgrade ? '/payment/upload' : '#'}
                      className={`
                        block w-full py-2 text-center rounded-lg font-medium transition-all
                        ${isUpgrade
                          ? 'bg-[#22AEAF] text-white hover:bg-[#1d9899]'
                          : 'border border-[#74739E]/30 text-[#74739E] dark:text-[#9493b8] cursor-not-allowed'
                        }
                      `}
                      onClick={(e) => !isUpgrade && e.preventDefault()}
                    >
                      {isUpgrade ? 'Upgrade' : 'Downgrade'}
                    </Link>
                  )}

                  {isCurrent && (
                    <div className="text-center py-2 text-sm text-[#22AEAF] font-medium">
                      Your Current Plan
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        {user.subscriptionTier !== 'free' && (
          <div className="bg-white dark:bg-[#252540] rounded-xl shadow-lg p-8">
            <h2 className="text-2xl font-bold text-[#2B2B6F] dark:text-white mb-6">
              Manage Subscription
            </h2>

            <div className="space-y-4">
              {user.subscriptionStatus === 'active' && (
                <>
                  <Link
                    href="/payment/upload"
                    className="flex items-center justify-between p-4 border border-[#74739E]/20 rounded-lg hover:border-[#22AEAF]/50 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <TrendingUp className="text-[#22AEAF]" size={20} />
                      <div>
                        <div className="font-medium text-[#2B2B6F] dark:text-white">
                          Upgrade Plan
                        </div>
                        <div className="text-sm text-[#74739E] dark:text-[#9493b8]">
                          Get more credits and features
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="text-[#74739E] group-hover:text-[#22AEAF] transition-colors" size={20} />
                  </Link>

                  <button
                    onClick={() => setShowCancelConfirm(true)}
                    className="flex items-center justify-between w-full p-4 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <XCircle className="text-red-500" size={20} />
                      <div className="text-left">
                        <div className="font-medium text-red-600 dark:text-red-400">
                          Cancel Subscription
                        </div>
                        <div className="text-sm text-[#74739E] dark:text-[#9493b8]">
                          You'll have access until {formatDate(user.subscriptionEndDate)}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="text-red-500" size={20} />
                  </button>
                </>
              )}

              {user.subscriptionStatus === 'canceled' && (
                <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="text-yellow-600 dark:text-yellow-400 mt-0.5" size={20} />
                    <div>
                      <div className="font-medium text-yellow-800 dark:text-yellow-300 mb-1">
                        Subscription Canceled
                      </div>
                      <div className="text-sm text-yellow-700 dark:text-yellow-400 mb-3">
                        Your subscription will end on {formatDate(user.subscriptionEndDate)}. 
                        You can reactivate anytime before then.
                      </div>
                      <Link
                        href="/payment/upload"
                        className="inline-block px-4 py-2 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all text-sm font-medium"
                      >
                        Reactivate Subscription
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Free Plan CTA */}
        {user.subscriptionTier === 'free' && (
          <div className="bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] rounded-xl p-8 text-white text-center">
            <h2 className="text-2xl font-bold mb-3">
              Unlock the Full Power of HookedIn
            </h2>
            <p className="text-white/90 mb-6 max-w-2xl mx-auto">
              Upgrade to a paid plan to access AI generation, scheduling, and unlimited drafts.
            </p>
            <Link
              href="/payment/upload"
              className="inline-block px-8 py-3 bg-white text-[#2B2B6F] rounded-lg hover:bg-gray-100 transition-all font-bold"
            >
              View Plans
            </Link>
          </div>
        )}
      </main>

      {/* Cancel Confirmation Modal */}
      {showCancelConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#252540] rounded-xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                <AlertCircle className="text-red-500" size={24} />
              </div>
              <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                Cancel Subscription?
              </h3>
            </div>

            <p className="text-[#74739E] dark:text-[#9493b8] mb-6">
              Are you sure you want to cancel your subscription? You'll lose access to:
            </p>

            <ul className="space-y-2 mb-6">
              <li className="flex items-center gap-2 text-[#74739E] dark:text-[#9493b8]">
                <XCircle size={16} className="text-red-500" />
                AI post generation
              </li>
              <li className="flex items-center gap-2 text-[#74739E] dark:text-[#9493b8]">
                <XCircle size={16} className="text-red-500" />
                LinkedIn scheduling
              </li>
              <li className="flex items-center gap-2 text-[#74739E] dark:text-[#9493b8]">
                <XCircle size={16} className="text-red-500" />
                Saved drafts
              </li>
            </ul>

            <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-6">
              You'll have access until {formatDate(user.subscriptionEndDate)}
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setShowCancelConfirm(false)}
                disabled={canceling}
                className="flex-1 px-4 py-3 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all font-medium"
              >
                Keep Subscription
              </button>
              <button
                onClick={handleCancelSubscription}
                disabled={canceling}
                className="flex-1 px-4 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all font-medium disabled:opacity-50"
              >
                {canceling ? 'Canceling...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
