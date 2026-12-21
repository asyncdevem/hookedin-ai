'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import { buttonClass, cx } from '@/components/ui/primitives';

type Status = 'loading' | 'success' | 'already-verified' | 'error';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [result, setResult] = useState<{ status: Status; message: string }>({ status: 'loading', message: '' });
  // A link without a token is an error we can show without calling the API.
  const { status, message } = token ? result : { status: 'error' as Status, message: 'This verification link is incomplete.' };
  const setStatus = (s: Status) => setResult((r) => ({ ...r, status: s }));
  const setMessage = (m: string) => setResult((r) => ({ ...r, message: m }));

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setStatus('error');
          setMessage(data.error || 'This link has expired or was already used.');
          return;
        }
        if (data.token) {
          localStorage.setItem('token', data.token);
          if (data.userId) localStorage.setItem('userId', data.userId);
        }
        setStatus(data.alreadyVerified ? 'already-verified' : 'success');
        setTimeout(() => router.push('/connect-linkedin'), 1500);
      } catch {
        if (!cancelled) {
          setStatus('error');
          setMessage('Could not reach the server. Check your connection and try again.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, router]);

  if (status === 'loading') {
    return <AuthShell title="Verifying your email…">{null}</AuthShell>;
  }

  if (status === 'error') {
    return (
      <AuthShell title="We could not verify your email" subtitle={message}>
        <div className="space-y-2">
          <Link href="/login" className={cx(buttonClass('primary'), 'w-full h-11')}>
            Go to log in
          </Link>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Log in with your email and password to get a new verification link.
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={status === 'success' ? 'Email verified' : 'Already verified'}
      subtitle="Next, connect your LinkedIn account so HookedIn can publish for you."
    >
      <Link href="/connect-linkedin" className={cx(buttonClass('primary'), 'w-full h-11')}>
        Continue
      </Link>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<AuthShell title="Verifying your email…">{null}</AuthShell>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
