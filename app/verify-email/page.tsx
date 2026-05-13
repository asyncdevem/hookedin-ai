'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'already-verified'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = searchParams.get('token');

    if (!token) {
      setStatus('error');
      setMessage('Invalid verification link');
      return;
    }

    verifyEmail(token);
  }, [searchParams]);

  const verifyEmail = async (token: string) => {
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });

      const data = await res.json();

      if (!res.ok) {
        setStatus('error');
        setMessage(data.error || 'Failed to verify email');
        return;
      }

      // Store token and redirect
      if (data.token) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('userId', data.userId);
      }

      if (data.alreadyVerified) {
        setStatus('already-verified');
        setMessage('Your email is already verified');
      } else {
        setStatus('success');
        setMessage('Your email has been verified successfully!');
      }

      // Redirect to connect LinkedIn page after a short delay
      setTimeout(() => {
        router.push('/connect-linkedin');
      }, 2000);
    } catch {
      setStatus('error');
      setMessage('Something went wrong. Please try again.');
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'success':
      case 'already-verified':
        return (
          <div className="w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        );
      case 'error':
        return (
          <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
        );
      default:
        return (
          <div className="w-16 h-16 bg-[#22AEAF]/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <div className="loader" style={{ width: '32px', height: '32px' }}></div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4 pt-20">
      <div className="w-full max-w-md">
        <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg text-center">
          {getStatusIcon()}
          
          <h1 className="text-2xl font-bold mb-4 text-[#2B2B6F] dark:text-white">
            {status === 'loading' && 'Verifying your email...'}
            {status === 'success' && 'Email verified!'}
            {status === 'already-verified' && 'Already verified'}
            {status === 'error' && 'Verification failed'}
          </h1>
          
          <p className="text-[#74739E] dark:text-[#9493b8] mb-6">
            {message}
          </p>

          {status === 'error' && (
            <div className="space-y-3">
              <Link
                href="/login"
                className="block w-full py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] transition-all"
              >
                Go to login
              </Link>
              <Link
                href="/signup"
                className="block w-full py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 text-[#2B2B6F] dark:text-white rounded-lg font-medium hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
              >
                Create new account
              </Link>
            </div>
          )}

          {(status === 'success' || status === 'already-verified') && (
            <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
              Redirecting you to connect your LinkedIn account...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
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
        <VerifyEmailContent />
      </Suspense>
      <Footer />
    </>
  );
}
