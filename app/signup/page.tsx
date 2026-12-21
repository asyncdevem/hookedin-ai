'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AuthShell, { OAuthButtons, Divider } from '@/components/AuthShell';
import { Notice, Field, buttonClass, inputClass, cx } from '@/components/ui/primitives';

const OAUTH_ERRORS: Record<string, string> = {
  github_auth_failed: 'GitHub sign-up failed. Please try again.',
  github_token_failed: 'GitHub sign-up failed. Please try again.',
  linkedin_auth_failed: 'LinkedIn sign-up failed. Please try again.',
  linkedin_token_failed: 'LinkedIn sign-up failed. Please try again.',
  no_email: 'We could not get an email address from that account.',
  github_auth_error: 'Something went wrong with GitHub.',
  linkedin_auth_error: 'Something went wrong with LinkedIn.',
};

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState('');

  useEffect(() => {
    const errorParam = searchParams.get('error');
    if (errorParam) setError(OAUTH_ERRORS[errorParam] || 'Sign-up failed. Please try again.');

    const token = searchParams.get('token');
    if (!token) return;
    localStorage.setItem('token', token);
    fetch('/api/user/profile', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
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
      })
      .catch(() => {})
      .finally(() => router.replace('/onboarding'));
  }, [searchParams, router]);

  const passwordTooShort = password.length > 0 && password.length < 8;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Use at least 8 characters for your password.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, name: name.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not create your account.');
        return;
      }
      setSentTo(data.email || email.trim());
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setLoading(true);
    setError('');
    setInfo('');
    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: sentTo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!data.success) throw new Error(data.error || 'Could not resend the email.');
      setInfo('Sent again. It can take a minute to arrive.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend the email.');
    } finally {
      setLoading(false);
    }
  };

  if (sentTo) {
    return (
      <AuthShell
        title="Check your email"
        subtitle={
          <>
            We sent a verification link to <span className="font-medium text-slate-900 dark:text-white">{sentTo}</span>. Open it to finish
            creating your account.
          </>
        }
      >
        {error && (
          <div className="mb-4">
            <Notice tone="error">{error}</Notice>
          </div>
        )}
        {info && (
          <div className="mb-4">
            <Notice tone="success">{info}</Notice>
          </div>
        )}
        <div className="space-y-2">
          <Link href="/login" className={cx(buttonClass('primary'), 'w-full h-11')}>
            Go to log in
          </Link>
          <button onClick={resend} disabled={loading} className={cx(buttonClass('secondary'), 'w-full h-11')}>
            {loading ? 'Sending…' : 'Resend the email'}
          </button>
        </div>
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Not there? Check your spam folder.</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="10 free AI posts. No card needed."
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-[#0a66c2] hover:underline">
            Log in
          </Link>
        </>
      }
    >
      {error && (
        <div className="mb-4">
          <Notice tone="error" onDismiss={() => setError('')}>
            {error}
          </Notice>
        </div>
      )}

      <OAuthButtons returnTo="/onboarding" label="Sign up with" />
      <Divider label="or with email" />

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Field label="Name" htmlFor="signup-name">
          <input id="signup-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={cx(inputClass, 'h-11')} />
        </Field>
        <Field label="Email" htmlFor="signup-email" required>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={cx(inputClass, 'h-11')}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="signup-password"
          required
          hint={<span className={passwordTooShort ? 'text-red-700 dark:text-red-400' : undefined}>At least 8 characters</span>}
        >
          <input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            aria-invalid={passwordTooShort || undefined}
            className={cx(inputClass, 'h-11')}
          />
        </Field>
        <button type="submit" disabled={loading || !email.trim() || !password} className={cx(buttonClass('primary'), 'w-full h-11')}>
          {loading ? 'Creating account…' : 'Create account'}
        </button>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          By creating an account you agree to the{' '}
          <Link href="/terms" className="underline">
            terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="underline">
            privacy policy
          </Link>
          .
        </p>
      </form>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<AuthShell title="Create your account">{null}</AuthShell>}>
      <SignupForm />
    </Suspense>
  );
}
