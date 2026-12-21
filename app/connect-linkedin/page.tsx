'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Check } from 'lucide-react';
import AuthShell from '@/components/AuthShell';
import { buttonClass, cx } from '@/components/ui/primitives';

const STEPS = ['Verify email', 'Connect LinkedIn', 'Set up your voice'];

function Progress({ current }: { current: number }) {
  return (
    <ol className="mb-8 flex items-center gap-2" aria-label="Setup progress">
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex-1">
            <div className={cx('h-1 rounded-full', done || active ? 'bg-[#0a66c2]' : 'bg-slate-200 dark:bg-slate-800')} />
            <div className={cx('mt-1.5 text-xs', active ? 'font-medium text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400')}>
              {done && <Check className="inline w-3 h-3 mr-0.5 -mt-0.5" aria-hidden />}
              {label}
              {active && <span className="sr-only"> (current step)</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function ConnectLinkedInPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState<{ name: string; email: string; avatar?: string } | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    fetch('/api/user/profile', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.linkedinId || data?.hasLinkedInAuth) {
          setConnected({ name: data.name, email: data.email, avatar: data.avatar });
          setTimeout(() => router.push('/onboarding'), 1500);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [router]);

  if (!ready) return <AuthShell title="Connect LinkedIn">{null}</AuthShell>;

  if (connected) {
    return (
      <AuthShell title="LinkedIn connected">
        <Progress current={2} />
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
          {connected.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={connected.avatar} alt="" className="w-10 h-10 rounded-full object-cover" />
          ) : (
            <span className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-sm font-semibold">
              {connected.name?.charAt(0)}
            </span>
          )}
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{connected.name}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{connected.email}</div>
          </div>
        </div>
        <Link href="/onboarding" className={cx(buttonClass('primary'), 'mt-6 w-full h-11')}>
          Continue
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Connect your LinkedIn account"
      subtitle="HookedIn needs permission to publish posts and schedules on your behalf."
      footer={
        <Link href="/onboarding" className="text-slate-600 dark:text-slate-300 hover:underline">
          Skip for now. You can connect later in Settings.
        </Link>
      }
    >
      <Progress current={1} />
      <ul className="space-y-2 mb-6 text-sm text-slate-700 dark:text-slate-300">
        <li className="flex gap-2">
          <Check className="w-4 h-4 mt-0.5 shrink-0 text-[#0a66c2]" aria-hidden />
          Publish and schedule posts to your profile
        </li>
        <li className="flex gap-2">
          <Check className="w-4 h-4 mt-0.5 shrink-0 text-[#0a66c2]" aria-hidden />
          Post to company pages you manage
        </li>
        <li className="flex gap-2">
          <Check className="w-4 h-4 mt-0.5 shrink-0 text-[#0a66c2]" aria-hidden />
          Disconnect any time in Settings
        </li>
      </ul>
      <a
        href="/api/auth/linkedin?returnTo=/onboarding"
        onClick={() => setConnecting(true)}
        className={cx(buttonClass('primary'), 'w-full h-11', connecting && 'pointer-events-none opacity-60')}
      >
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
        {connecting ? 'Opening LinkedIn…' : 'Connect LinkedIn'}
      </a>
    </AuthShell>
  );
}
