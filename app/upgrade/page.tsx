'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function UpgradePage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (token && userStr) {
      setIsAuthenticated(true);
      try {
        const user = JSON.parse(userStr);
        setUserEmail(user.email);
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
              <Link href="/dashboard" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
                Back to Dashboard
              </Link>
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

      <main className="max-w-6xl mx-auto px-6 py-16">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold text-[#2B2B6F] dark:text-white mb-4">
            Upgrade to Pro
          </h1>
          <p className="text-xl text-[#74739E] dark:text-[#9493b8] max-w-2xl mx-auto">
            Unlock AI-powered post generation, save unlimited drafts, and take your LinkedIn presence to the next level.
          </p>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-2 gap-8 mb-16">
          {/* Free Plan */}
          <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg border-2 border-[#74739E]/20">
            <div className="mb-6">
              <div className="inline-block px-3 py-1 bg-[#74739E]/10 text-[#74739E] dark:text-[#9493b8] rounded-full text-sm font-medium mb-4">
                FREE
              </div>
              <div className="text-4xl font-bold text-[#2B2B6F] dark:text-white mb-2">
                $0<span className="text-xl text-[#74739E] dark:text-[#9493b8]">/month</span>
              </div>
              <p className="text-[#74739E] dark:text-[#9493b8]">
                Perfect for trying out HookedIn
              </p>
            </div>

            <div className="space-y-4 mb-8">
              <div className="flex items-start gap-3">
                <span className="text-green-500 text-xl">✓</span>
                <span className="text-[#2B2B6F] dark:text-white">
                  <strong>Free formatting tool</strong> - Bold, italic, and more
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-green-500 text-xl">✓</span>
                <span className="text-[#2B2B6F] dark:text-white">
                  <strong>LinkedIn preview</strong> - See how posts look
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-green-500 text-xl">✓</span>
                <span className="text-[#2B2B6F] dark:text-white">
                  <strong>Copy to clipboard</strong> - One-click copying
                </span>
              </div>
              <div className="flex items-start gap-3 opacity-50">
                <span className="text-red-500 text-xl">✗</span>
                <span className="text-[#2B2B6F] dark:text-white">
                  AI post generation
                </span>
              </div>
              <div className="flex items-start gap-3 opacity-50">
                <span className="text-red-500 text-xl">✗</span>
                <span className="text-[#2B2B6F] dark:text-white">
                  Save drafts
                </span>
              </div>
              <div className="flex items-start gap-3 opacity-50">
                <span className="text-red-500 text-xl">✗</span>
                <span className="text-[#2B2B6F] dark:text-white">
                  Priority support
                </span>
              </div>
            </div>

            <Link
              href="/format"
              className="block w-full py-3 text-center border-2 border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all font-medium"
            >
              Try Free Tool
            </Link>
          </div>

          {/* Pro Plan */}
          <div className="bg-gradient-to-br from-[#22AEAF] to-[#2B2B6F] rounded-xl p-8 shadow-2xl border-2 border-[#22AEAF] relative overflow-hidden">
            <div className="absolute top-4 right-4 bg-white text-[#2B2B6F] px-3 py-1 rounded-full text-xs font-bold">
              POPULAR
            </div>
            
            <div className="mb-6">
              <div className="inline-block px-3 py-1 bg-white/20 text-white rounded-full text-sm font-medium mb-4">
                PRO
              </div>
              <div className="text-4xl font-bold text-white mb-2">
                $19<span className="text-xl text-white/80">/month</span>
              </div>
              <p className="text-white/90">
                Everything you need to dominate LinkedIn
              </p>
            </div>

            <div className="space-y-4 mb-8">
              <div className="flex items-start gap-3">
                <span className="text-white text-xl">✓</span>
                <span className="text-white">
                  <strong>Everything in Free</strong>
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-white text-xl">✓</span>
                <span className="text-white">
                  <strong>Unlimited AI generation</strong> - Create posts instantly
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-white text-xl">✓</span>
                <span className="text-white">
                  <strong>Save unlimited drafts</strong> - Never lose your work
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-white text-xl">✓</span>
                <span className="text-white">
                  <strong>Custom tone & style</strong> - Match your brand
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-white text-xl">✓</span>
                <span className="text-white">
                  <strong>Advanced formatting</strong> - Unique text styles
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-white text-xl">✓</span>
                <span className="text-white">
                  <strong>Priority support</strong> - Get help fast
                </span>
              </div>
            </div>

            <Link
              href="/payment/upload"
              className="block w-full py-3 text-center bg-white text-[#2B2B6F] rounded-lg hover:bg-gray-100 transition-all font-bold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              Upgrade to Pro
            </Link>
          </div>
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
                  <th className="text-center py-4 px-4 text-[#74739E] dark:text-[#9493b8] font-semibold">Free</th>
                  <th className="text-center py-4 px-4 text-[#22AEAF] font-semibold">Pro</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white">Text Formatting</td>
                  <td className="text-center py-4 px-4 text-green-500">✓</td>
                  <td className="text-center py-4 px-4 text-green-500">✓</td>
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white">LinkedIn Preview</td>
                  <td className="text-center py-4 px-4 text-green-500">✓</td>
                  <td className="text-center py-4 px-4 text-green-500">✓</td>
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white">Copy to Clipboard</td>
                  <td className="text-center py-4 px-4 text-green-500">✓</td>
                  <td className="text-center py-4 px-4 text-green-500">✓</td>
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white">AI Post Generation</td>
                  <td className="text-center py-4 px-4 text-red-500">✗</td>
                  <td className="text-center py-4 px-4 text-green-500">✓ Unlimited</td>
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white">Save Drafts</td>
                  <td className="text-center py-4 px-4 text-red-500">✗</td>
                  <td className="text-center py-4 px-4 text-green-500">✓ Unlimited</td>
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white">Custom Tone & Style</td>
                  <td className="text-center py-4 px-4 text-red-500">✗</td>
                  <td className="text-center py-4 px-4 text-green-500">✓</td>
                </tr>
                <tr className="border-b border-[#74739E]/10">
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white">Advanced Formatting</td>
                  <td className="text-center py-4 px-4 text-red-500">✗</td>
                  <td className="text-center py-4 px-4 text-green-500">✓</td>
                </tr>
                <tr>
                  <td className="py-4 px-4 text-[#2B2B6F] dark:text-white">Priority Support</td>
                  <td className="text-center py-4 px-4 text-red-500">✗</td>
                  <td className="text-center py-4 px-4 text-green-500">✓</td>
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
