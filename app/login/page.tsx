'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    console.log('[Login Page] useEffect triggered');
    // Handle OAuth callback with token in URL
    const token = searchParams.get('token');
    const errorParam = searchParams.get('error');

    console.log('[Login Page] URL params:', { 
      hasToken: !!token, 
      error: errorParam,
      fullUrl: typeof window !== 'undefined' ? window.location.href : ''
    });

    if (errorParam) {
      const errorMessages: Record<string, string> = {
        'github_auth_failed': 'GitHub authentication failed',
        'github_token_failed': 'Failed to get GitHub access token',
        'linkedin_auth_failed': 'LinkedIn authentication failed',
        'linkedin_token_failed': 'Failed to get LinkedIn access token',
        'no_email': 'No email found in your GitHub account. Please make sure your GitHub account has a verified email address and that you grant email access permission.',
        'github_auth_error': 'An error occurred during GitHub authentication',
        'linkedin_auth_error': 'An error occurred during LinkedIn authentication',
      };
      const errorMessage = errorMessages[errorParam] || 'Authentication failed';
      console.log('[Login Page] Error detected:', errorMessage);
      setError(errorMessage);
      return;
    }

    if (token) {
      console.log('[Login Page] Token found, storing and fetching user profile...');
      try {
        localStorage.setItem('token', token);
        // Fetch user profile then redirect
        // All users (including admins) go to dashboard - admins can access /admin via navigation
        fetchUserProfile(token).then(() => {
          console.log('[Login Page] Profile fetched, redirecting to dashboard...');
          router.push('/dashboard');
        });
      } catch (e) {
        console.error('[Login Page] Error during auth:', e);
        setError('Failed to complete authentication');
      }
    } else {
      console.log('[Login Page] No token in URL, staying on login page');
    }
  }, [searchParams, router]);

  const fetchUserProfile = async (token: string) => {
    try {
      const res = await fetch('/api/user/profile', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        localStorage.setItem('user', JSON.stringify({
          id: data.id,
          email: data.email,
          name: data.name,
          role: data.role,
          avatar: data.avatar,
          subscriptionTier: data.subscriptionTier,
          subscriptionStatus: data.subscriptionStatus,
          creditsRemaining: data.creditsRemaining,
          creditsTotal: data.creditsTotal,
          creditsResetDate: data.creditsResetDate,
          isPaid: data.isPaid,
          hasLinkedInAuth: data.hasLinkedInAuth,
          emailVerified: data.emailVerified,
          onboardingCompleted: data.onboardingCompleted,
        }));
        
        // Return the user data so we can determine redirect
        return data;
      }
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
      throw error;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        // Handle email verification required
        if (data.requiresVerification) {
          setError('Please verify your email before logging in. Check your inbox for the verification link.');
          setLoading(false);
          return;
        }
        setError(data.error || 'Login failed');
        setLoading(false);
        return;
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      
      // Redirect based on backend recommendation
      router.push(data.redirectTo || '/dashboard');
    } catch {
      setError('Something went wrong');
      setLoading(false);
    }
  };

  const handleGitHubLogin = () => {
    window.location.href = '/api/auth/github?returnTo=/dashboard';
  };

  const handleLinkedInLogin = () => {
    // Explicitly set returnTo parameter
    window.location.href = '/api/auth/linkedin?returnTo=' + encodeURIComponent('/dashboard');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4 pt-20">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2 text-[#2B2B6F] dark:text-white">Welcome back</h1>
          <p className="text-[#74739E] dark:text-[#9493b8]">Log in to continue writing</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm border border-red-200 dark:border-red-800">
              {error}
            </div>
          )}

          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] focus:border-transparent transition-all"
              placeholder="you@example.com"
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] focus:border-transparent transition-all"
              placeholder="Your password"
            />
          </div>

          <div className="mb-6 text-right">
            <Link href="/forgot-password" className="text-sm text-[#22AEAF] hover:text-[#1d9899] transition-colors">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="loader" style={{ width: '20px', height: '20px' }}></div>
                <span>Logging in...</span>
              </>
            ) : (
              'Log in'
            )}
          </button>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#74739E]/30 dark:border-[#74739E]/50"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white dark:bg-[#252540] text-[#74739E] dark:text-[#9493b8]">
                Or continue with
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleGitHubLogin}
              className="flex items-center justify-center gap-2 py-3 px-4 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
              </svg>
              <span className="text-sm font-medium text-[#2B2B6F] dark:text-white">GitHub</span>
            </button>

            <button
              type="button"
              onClick={handleLinkedInLogin}
              className="flex items-center justify-center gap-2 py-3 px-4 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
              </svg>
              <span className="text-sm font-medium text-[#2B2B6F] dark:text-white">LinkedIn</span>
            </button>
          </div>

          <p className="mt-6 text-center text-sm text-[#74739E] dark:text-[#9493b8]">
            Don&apos;t have an account?{' '}
            <Link href="/signup" className="font-medium text-[#22AEAF] hover:text-[#1d9899] transition-colors">
              Sign up
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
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
        <LoginForm />
      </Suspense>
      <Footer />
    </>
  );
}
