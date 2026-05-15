'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email) {
      setError('Please enter your email address.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.');
        setLoading(false);
        return;
      }

      setSent(true);
      setLoading(false);
    } catch {
      setError('Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4 pt-20">
        <div className="w-full max-w-md">
          <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg text-center">
            <div className="w-16 h-16 bg-[#22AEAF]/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-[#22AEAF]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold mb-4 text-[#2B2B6F] dark:text-white">Check your email</h1>
            <p className="text-[#74739E] dark:text-[#9493b8] mb-6">
              If an account exists with that email, we&apos;ve sent a password reset link. Check your inbox and spam folder.
            </p>
            <Link
              href="/login"
              className="block w-full py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] transition-all"
            >
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4 pt-20">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2 text-[#2B2B6F] dark:text-white">Forgot your password?</h1>
          <p className="text-[#74739E] dark:text-[#9493b8]">Enter your email and we&apos;ll send you a reset link</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm border border-red-200 dark:border-red-800">
              {error}
            </div>
          )}

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">Email address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] focus:border-transparent transition-all"
              placeholder="you@example.com"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="loader" style={{ width: '20px', height: '20px' }}></div>
                <span>Sending reset link...</span>
              </>
            ) : (
              'Send Reset Link'
            )}
          </button>

          <p className="mt-6 text-center text-sm text-[#74739E] dark:text-[#9493b8]">
            Remember your password?{' '}
            <Link href="/login" className="font-medium text-[#22AEAF] hover:text-[#1d9899] transition-colors">
              Log in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <>
      <Header />
      <Suspense fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4 pt-20">
          <div className="text-center">
            <div className="loader mx-auto mb-4"></div>
            <p className="text-[#74739E] dark:text-[#9493b8]">Loading...</p>
          </div>
        </div>
      }>
        <ForgotPasswordForm />
      </Suspense>
      <Footer />
    </>
  );
}
