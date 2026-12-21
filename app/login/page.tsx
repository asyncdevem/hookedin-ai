'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AuthShell, { OAuthButtons, Divider, safeReturnTo } from '@/components/AuthShell';
import { Notice, Field, buttonClass, inputClass, cx } from '@/components/ui/primitives';

const OAUTH_ERRORS: Record<string, string> = {
  github_auth_failed: 'GitHub sign-in failed. Please try again.',
  github_token_failed: 'GitHub sign-in failed. Please try again.',
  linkedin_auth_failed: 'LinkedIn sign-in failed. Please try again.',
  linkedin_token_failed: 'LinkedIn sign-in failed. Please try again.',
  no_email: 'Your GitHub account has no verified email we can use. Add one in GitHub, allow email access, and try again.',
  github_auth_error: 'Something went wrong signing in with GitHub.',
  linkedin_auth_error: 'Something went wrong signing in with LinkedIn.',
};

async function cacheProfile(token: string) {
  const res = await fetch('/api/user/profile', { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return;
  const data = await res.json();
  localStorage.setItem(
    'user',
    JSON.stringify({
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
    })
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = safeReturnTo(searchParams.get('returnTo'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [finishingOAuth, setFinishingOAuth] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resent, setResent] = useState(false);

  const resendVerification = async () => {
    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!data.success) throw new Error(data.error || 'Could not send a new link.');
      setResent(true);
      setNeedsVerification(false);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send a new link.');
    }
  };

  // OAuth callback lands here with ?token=... or ?error=...
  useEffect(() => {
    const errorParam = searchParams.get('error');
    if (errorParam) {
      setError(OAUTH_ERRORS[errorParam] || 'Sign-in failed. Please try again.');
      return;
    }
    const token = searchParams.get('token');
    if (!token) return;
    setFinishingOAuth(true);
    localStorage.setItem('token', token);
    cacheProfile(token)
      .catch(() => {})
      .finally(() => router.replace(returnTo));
  }, [searchParams, router, returnTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNeedsVerification(!!data.requiresVerification);
        setError(
          data.requiresVerification
            ? 'Verify your email first. Use the link we sent you, or get a new one.'
            : data.error || 'Email or password is incorrect.'
        );
        return;
      }
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      router.push(searchParams.get('returnTo') ? returnTo : data.redirectTo || '/dashboard');
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  if (finishingOAuth) {
    return (
      <AuthShell title="Signing you in…">
        <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-label="Signing in">
          <div className="h-full w-1/3 bg-[#0a66c2] animate-pulse" />
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Log in"
      subtitle="Welcome back."
      footer={
        <>
          New to HookedIn?{' '}
          <Link href="/signup" className="font-medium text-[#0a66c2] hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {error ? (
        <div className="mb-4">
          <Notice tone="error" onDismiss={() => setError('')}>
            {error}
            {needsVerification && email.trim() && (
              <button type="button" onClick={resendVerification} className="ml-1 font-medium underline underline-offset-2">
                Send a new link
              </button>
            )}
          </Notice>
        </div>
      ) : resent ? (
        <div className="mb-4">
          <Notice tone="success">A new verification link is on its way. Check your inbox.</Notice>
        </div>
      ) : searchParams.get('reset') === 'success' ? (
        <div className="mb-4">
          <Notice tone="success">Password updated. Log in with your new password.</Notice>
        </div>
      ) : searchParams.get('verified') === 'true' ? (
        <div className="mb-4">
          <Notice tone="success">Email verified. You can log in now.</Notice>
        </div>
      ) : null}

      <OAuthButtons returnTo={returnTo} />
      <Divider label="or with email" />

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email" htmlFor="login-email">
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={cx(inputClass, 'h-11')}
          />
        </Field>
        <div>
          <div className="flex items-baseline justify-between mb-1.5">
            <label htmlFor="login-password" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Password
            </label>
            <Link href="/forgot-password" className="text-sm text-[#0a66c2] hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className={cx(inputClass, 'h-11')}
          />
        </div>
        <button type="submit" disabled={loading} className={cx(buttonClass('primary'), 'w-full h-11')}>
          {loading ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthShell title="Log in">{null}</AuthShell>}>
      <LoginForm />
    </Suspense>
  );
}
