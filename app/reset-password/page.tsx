'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Invalid or missing reset token. Please request a new password reset link.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to reset password. Please request a new reset link.');
        setLoading(false);
        return;
      }

      setSuccess(true);
      setLoading(false);

      // Redirect to login after 3 seconds
      setTimeout(() => {
        router.push('/login');
      }, 3000);
    } catch {
      setError('Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4 pt-20">
        <div className="w-full max-w-md">
          <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg text-center">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold mb-4 text-[#2B2B6F] dark:text-white">Invalid Reset Link</h1>
            <p className="text-[#74739E] dark:text-[#9493b8] mb-6">
              This password reset link is missing or invalid. Please request a new one.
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

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4 pt-20">
        <div className="w-full max-w-md">
          <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg text-center">
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold mb-4 text-[#2B2B6F] dark:text-white">Password Reset!</h1>
            <p className="text-[#74739E] dark:text-[#9493b8] mb-6">
              Your password has been reset successfully. Redirecting you to login...
            </p>
            <Link
              href="/login"
              className="block w-full py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] transition-all"
            >
              Go to Login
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
          <h1 className="text-3xl font-bold mb-2 text-[#2B2B6F] dark:text-white">Reset your password</h1>
          <p className="text-[#74739E] dark:text-[#9493b8]">Choose a new password for your account</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm border border-red-200 dark:border-red-800">
              {error}
            </div>
          )}

          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">New Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] focus:border-transparent transition-all"
              placeholder="At least 8 characters"
            />
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] focus:border-transparent transition-all"
              placeholder="Confirm your new password"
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
                <span>Resetting password...</span>
              </>
            ) : (
              'Reset Password'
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

export default function ResetPasswordPage() {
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
        <ResetPasswordForm />
      </Suspense>
      <Footer />
    </>
  );
}
