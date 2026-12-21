'use client';

import { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import AuthShell from '@/components/AuthShell';
import { Notice, Field, buttonClass, inputClass, cx } from '@/components/ui/primitives';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const tooShort = password.length > 0 && password.length < 8;
  const mismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== confirmPassword) return setError('The two passwords do not match.');
    if (!token) return;

    setLoading(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not reset your password.');
      router.push('/login?reset=success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset your password.');
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AuthShell
        title="This link does not work"
        subtitle="The reset link is missing or has expired."
        footer={
          <Link href="/login" className="font-medium text-[#0a66c2] hover:underline">
            Back to log in
          </Link>
        }
      >
        <Link href="/forgot-password" className={cx(buttonClass('primary'), 'w-full h-11')}>
          Send a new link
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Set a new password">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <Notice tone="error">{error}</Notice>}
        <Field
          label="New password"
          htmlFor="reset-password"
          hint={<span className={tooShort ? 'text-red-700 dark:text-red-400' : undefined}>At least 8 characters</span>}
        >
          <div className="relative">
            <input
              id="reset-password"
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={tooShort || undefined}
              className={cx(inputClass, 'h-11 pr-11')}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute right-1 top-1/2 -translate-y-1/2 p-2 rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-white"
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </Field>
        <Field
          label="Confirm new password"
          htmlFor="reset-confirm"
          hint={mismatch ? <span className="text-red-700 dark:text-red-400">Passwords do not match</span> : undefined}
        >
          <input
            id="reset-confirm"
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            aria-invalid={mismatch || undefined}
            className={cx(inputClass, 'h-11')}
          />
        </Field>
        <button type="submit" disabled={loading} className={cx(buttonClass('primary'), 'w-full h-11')}>
          {loading ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthShell title="Set a new password">{null}</AuthShell>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
