'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { PRICING_PLANS, type SubscriptionTier } from '@/config/pricing';
import { Check, X } from 'lucide-react';

export default function UpgradePage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [currentTier, setCurrentTier] = useState<SubscriptionTier>('free');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (token && userStr) {
      setIsAuthenticated(true);
      try {
        const user = JSON.parse(userStr);
        setUserEmail(user.email);
        setCurrentTier(user.subscriptionTier || 'free');
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/" className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
            HookedIn
          </Link>
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <Link href="/subscription" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
                  Manage Subscription
                </Link>
                <Link href="/dashboard" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
                  Dashboard
                </Link>
              </>
            ) : (
              <>
                <Link href="/login" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
                  Login
                </Link>
                <Link href="/signup" className="px-4 py-2 text-sm bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-sm">
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-16">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold text-[#2B2B6F] dark:text-white mb-4">
            Choose Your Plan
          </h1>
          <p className="text-xl text-[#74739E] dark:text-[#9493b8] max-w-2xl mx-auto">
            Unlock AI-powered content creation with credits-based pricing. Start free, upgrade anytime.
          </p>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {PRICING_PLANS.map((plan) => {
            const isCurrent = plan.id === currentTier;
            const isUpgrade = PRICING_PLANS.findIndex(p => p.id === currentTier) < 
                             PRICING_PLANS.findIndex(p => p.id === plan.id);

            return (
              <div
                key={plan.id}
                className={`
                  bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg border-2 transition-all relative
                  ${plan.popular 
                    ? 'border-[#22AEAF] ring-2 ring-[#22AEAF]/20 scale-105' 
                    : 'border-[#74739E]/20'
                  }
                  ${isCurrent ? 'ring-2 ring-green-500/50' : ''}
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
                    <span className="bg-green-500 text-white px-3 py-1 rounded-full text-xs font-bold">
                      CURRENT
                    </span>
                  </div>
                )}

                <div className="mb-6">
                  <div className="inline-block px-3 py-1 bg-[#74739E]/10 text-[#74739E] dark:text-[#9493b8] rounded-full text-sm font-medium mb-4">
                    {plan.name.toUpperCase()}
                  </div>
                  <div className="text-4xl font-bold text-[#2B2B6F] dark:text-white mb-2">
                    ${plan.price}
                    <span className="text-xl text-[#74739E] dark:text-[#9493b8]">/month</span>
                  </div>
                  <p className="text-[#74739E] dark:text-[#9493b8] text-sm mb-2">
                    {plan.description}
                  </p>
                  <p className="text-[#22AEAF] font-semibold text-sm">
                    {plan.credits} credits/month
                  </p>
                </div>

                <div className="space-y-3 mb-6">
                  {plan.features.slice(0, 6).map((feature, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      {feature.included ? (
                        <Check size={16} className="text-green-500 mt-0.5 flex-shrink-0" />
                      ) : (
                        <X size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
                      )}
                      <span className={`text-sm ${feature.included ? 'text-[#2B2B6F] dark:text-white' : 'text-[#74739E] dark:text-[#9493b8] opacity-50'}`}>
                        {feature.name}
                        {feature.value && (
                          <span className="block text-xs text-[#74739E] dark:text-[#9493b8]">
                            {feature.value}
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>

                {!isCurrent ? (
                  <Link
                    href={isUpgrade ? '/payment/upload' : '#'}
                    className={`
                      block w-full py-3 text-center rounded-lg font-medium transition-all
                      ${isUpgrade
                        ? plan.popular
                          ? 'bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white hover:shadow-lg'
                          : 'bg-[#22AEAF] text-white hover:bg-[#1d9899]'
                        : 'border border-[#74739E]/30 text-[#74739E] dark:text-[#9493b8] cursor-not-allowed'
                      }
                    `}
                    onClick={(e) => !isUpgrade && e.preventDefault()}
                  >
                    {isUpgrade ? (plan.id === 'free' ? 'Get Started' : 'Upgrade') : 'Current Plan'}
                  </Link>
                ) : (
                  <div className="text-center py-3 text-sm text-green-600 dark:text-green-400 font-medium border border-green-500/30 rounded-lg">
                    Your Current Plan
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Feature Comparison Table */}
        <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg mb-16">
          <h2 className="text-2xl font-bold text-[#2B2B6F] dark:text-white mb-6 text-center">
            Feature Comparison
          </h2>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#74739E]/20">
                  <th className="text-left py-4 px-4 text-[#2B2B6F] dark:text-white font-semibold">Feature</th>
                  {PRICING_PLANS.map(plan => (
                    <th key={plan.id} className="text-center py-4 px-4 font-semibold" style={{ color: plan.popular ? '#22AEAF' : undefined }}>
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white font-medium">AI Credits/Month</td>
                  {PRICING_PLANS.map(plan => (
                    <td key={plan.id} className="text-center py-4 px-4 text-[#2B2B6F] dark:text-white">
                      {plan.credits}
                      {plan.id === 'free' && <span className="text-xs text-[#74739E] block">one-time</span>}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white font-medium">Format Tool</td>
                  {PRICING_PLANS.map(plan => (
                    <td key={plan.id} className="text-center py-4 px-4">
                      <Check className="inline text-green-500" size={20} />
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white font-medium">LinkedIn Scheduling</td>
                  {PRICING_PLANS.map(plan => (
                    <td key={plan.id} className="text-center py-4 px-4">
                      {plan.limits.scheduling === 0 ? (
                        <X className="inline text-red-500" size={20} />
                      ) : (
                        <div>
                          <Check className="inline text-green-500" size={20} />
                          {typeof plan.limits.scheduling === 'number' && (
                            <span className="text-xs text-[#74739E] block">{plan.limits.scheduling}/mo</span>
                          )}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white font-medium">Draft Management</td>
                  {PRICING_PLANS.map(plan => (
                    <td key={plan.id} className="text-center py-4 px-4">
                      {plan.limits.drafts === 0 ? (
                        <X className="inline text-red-500" size={20} />
                      ) : (
                        <Check className="inline text-green-500" size={20} />
                      )}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white font-medium">Credit Rollover</td>
                  {PRICING_PLANS.map(plan => (
                    <td key={plan.id} className="text-center py-4 px-4 text-[#2B2B6F] dark:text-white">
                      {plan.limits.creditRollover > 0 ? (
                        <div>
                          <Check className="inline text-green-500" size={20} />
                          <span className="text-xs text-[#74739E] block">up to {plan.limits.creditRollover}</span>
                        </div>
                      ) : (
                        <X className="inline text-red-500" size={20} />
                      )}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white font-medium">Analytics Dashboard</td>
                  {PRICING_PLANS.map(plan => (
                    <td key={plan.id} className="text-center py-4 px-4">
                      {plan.features.find(f => f.name.includes('Analytics'))?.included ? (
                        <Check className="inline text-green-500" size={20} />
                      ) : (
                        <X className="inline text-red-500" size={20} />
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white font-medium">Priority Support</td>
                  {PRICING_PLANS.map(plan => (
                    <td key={plan.id} className="text-center py-4 px-4">
                      {plan.features.find(f => f.name.includes('Support') || f.name.includes('support'))?.included ? (
                        <Check className="inline text-green-500" size={20} />
                      ) : (
                        <X className="inline text-red-500" size={20} />
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* FAQ Section */}
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-8 text-center">
            Frequently Asked Questions
          </h2>
          
          <div className="space-y-6">
            <div className="bg-white dark:bg-[#252540] rounded-lg p-6 shadow-md">
              <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">
                Can I try Pro before committing?
              </h3>
              <p className="text-[#74739E] dark:text-[#9493b8]">
                Yes! We offer a 7-day free trial for all new Pro subscribers. Cancel anytime during the trial period.
              </p>
            </div>

            <div className="bg-white dark:bg-[#252540] rounded-lg p-6 shadow-md">
              <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">
                What payment methods do you accept?
              </h3>
              <p className="text-[#74739E] dark:text-[#9493b8]">
                We accept all major credit cards (Visa, Mastercard, American Express) through our secure Stripe integration.
              </p>
            </div>

            <div className="bg-white dark:bg-[#252540] rounded-lg p-6 shadow-md">
              <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">
                Can I cancel my subscription anytime?
              </h3>
              <p className="text-[#74739E] dark:text-[#9493b8]">
                Absolutely! You can cancel your Pro subscription at any time from your account settings. You'll continue to have access until the end of your billing period.
              </p>
            </div>

            <div className="bg-white dark:bg-[#252540] rounded-lg p-6 shadow-md">
              <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">
                What happens to my drafts if I downgrade?
              </h3>
              <p className="text-[#74739E] dark:text-[#9493b8]">
                Your saved drafts will remain accessible in read-only mode. You can still view and copy them, but you won't be able to save new drafts until you upgrade again.
              </p>
            </div>
          </div>
        </div>

        {/* CTA Section */}
        <div className="mt-16 text-center">
          <div className="bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] rounded-xl p-12 text-white">
            <h2 className="text-3xl font-bold mb-4">
              Ready to Transform Your LinkedIn Presence?
            </h2>
            <p className="text-xl mb-8 text-white/90">
              Join hundreds of professionals creating engaging content with HookedIn Pro.
            </p>
            <Link
              href="/payment/upload"
              className="inline-block px-8 py-4 bg-white text-[#2B2B6F] rounded-lg hover:bg-gray-100 transition-all font-bold text-lg shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              Upgrade Now
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
