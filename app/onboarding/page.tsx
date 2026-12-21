'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { Notice, Field, buttonClass, inputClass, cx } from '@/components/ui/primitives';

const NICHES = ['Tech', 'Career', 'Marketing', 'Sales', 'Leadership', 'Entrepreneurship', 'Finance', 'Other'];
const TONES = [
  { id: 'professional', label: 'Professional', desc: 'Clear and polished' },
  { id: 'conversational', label: 'Conversational', desc: 'Like talking to a colleague' },
  { id: 'bold', label: 'Direct', desc: 'Short sentences, strong opinions' },
  { id: 'storytelling', label: 'Narrative', desc: 'Starts from a story' },
];
const STEP_TITLES = ['What do you write about?', 'How should posts sound?', 'Bring your own Gemini key'];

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

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const [niche, setNiche] = useState('');
  const [tone, setTone] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [apiKey, setApiKey] = useState('');
  const [keyStatus, setKeyStatus] = useState<'idle' | 'testing' | 'valid' | 'invalid'>('idle');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const timezones = useMemo(() => {
    try {
      return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    const urlToken = searchParams.get('token');
    if (urlToken) {
      localStorage.setItem('token', urlToken);
      cacheProfile(urlToken).catch(() => {});
      router.replace('/onboarding');
    } else if (!localStorage.getItem('token')) {
      router.push('/login');
      return;
    }
    try {
      setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    } catch {
      // Keep UTC
    }
    setReady(true);
  }, [router, searchParams]);

  const testKey = async () => {
    setKeyStatus('testing');
    try {
      const res = await fetch('/api/user/api-key/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKey.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      setKeyStatus(data.valid ? 'valid' : 'invalid');
    } catch {
      setKeyStatus('invalid');
    }
  };

  const finish = async (withKey: boolean) => {
    const token = localStorage.getItem('token');
    if (!token) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ niche, defaultTone: tone, timezone, onboardingCompleted: true }),
      });
      if (!res.ok) throw new Error('Could not save your settings.');

      if (withKey && apiKey.trim()) {
        const keyRes = await fetch('/api/user/api-key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ apiKey: apiKey.trim() }),
        });
        if (!keyRes.ok) throw new Error('Your settings were saved, but the API key was not. Add it later in Settings.');
      }
      await cacheProfile(token).catch(() => {});
      router.push('/generate');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your settings.');
      setSaving(false);
    }
  };

  if (!ready) return <AuthShell title="Setting up…">{null}</AuthShell>;

  const chip = (active: boolean) =>
    cx(
      'h-10 px-4 rounded-full border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2]',
      active
        ? 'bg-[#0a66c2] border-[#0a66c2] text-white'
        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0a66c2] hover:text-[#0a66c2]'
    );

  return (
    <AuthShell title={STEP_TITLES[step]} subtitle={`Step ${step + 1} of 3`}>
      <div className="mb-6 flex gap-1.5" aria-hidden>
        {STEP_TITLES.map((_, i) => (
          <span key={i} className={cx('h-1 flex-1 rounded-full', i <= step ? 'bg-[#0a66c2]' : 'bg-slate-200 dark:bg-slate-800')} />
        ))}
      </div>

      {error && (
        <div className="mb-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {step === 0 && (
        <>
          <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">We use this to suggest topics and pick examples.</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Niche">
            {NICHES.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={niche === n} onClick={() => setNiche(n)} className={chip(niche === n)}>
                {n}
              </button>
            ))}
          </div>
          <button onClick={() => setStep(1)} disabled={!niche} className={cx(buttonClass('primary'), 'mt-8 w-full h-11')}>
            Continue
          </button>
        </>
      )}

      {step === 1 && (
        <>
          <div className="space-y-2" role="radiogroup" aria-label="Default tone">
            {TONES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={tone === t.id}
                onClick={() => setTone(t.id)}
                className={cx(
                  'w-full text-left p-3 rounded-lg border transition-colors',
                  tone === t.id ? 'border-[#0a66c2] bg-blue-50 dark:bg-blue-950/40' : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                )}
              >
                <div className="text-sm font-medium text-slate-900 dark:text-white">{t.label}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{t.desc}</div>
              </button>
            ))}
          </div>
          <div className="mt-6">
            <Field label="Your time zone" htmlFor="ob-timezone" hint="Used to schedule posts at your local time.">
              {timezones.length ? (
                <select id="ob-timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={cx(inputClass, 'h-11')}>
                  {!timezones.includes(timezone) && <option value={timezone}>{timezone}</option>}
                  {timezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              ) : (
                <input id="ob-timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={cx(inputClass, 'h-11')} />
              )}
            </Field>
          </div>
          <div className="mt-8 flex gap-2">
            <button onClick={() => setStep(0)} className={cx(buttonClass('secondary'), 'h-11 flex-1')}>
              Back
            </button>
            <button onClick={() => setStep(2)} disabled={!tone || !timezone} className={cx(buttonClass('primary'), 'h-11 flex-1')}>
              Continue
            </button>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Optional. You already have 10 free AI posts. Add your own key only if you plan to use the BYOK plan, which has no credit limits.
          </p>
          <div className="mt-4">
            <Field
              label="Gemini API key"
              htmlFor="ob-key"
              hint={
                <>
                  Create one in{' '}
                  <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-[#0a66c2] underline">
                    Google AI Studio
                  </a>
                  . It is stored encrypted.
                </>
              }
            >
              <div className="flex gap-2">
                <input
                  id="ob-key"
                  type="password"
                  autoComplete="off"
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setKeyStatus('idle');
                  }}
                  placeholder="AIza…"
                  className={cx(inputClass, 'h-11 font-mono')}
                />
                <button onClick={testKey} disabled={!apiKey.trim() || keyStatus === 'testing'} className={cx(buttonClass('secondary'), 'h-11')}>
                  {keyStatus === 'testing' ? 'Testing…' : 'Test'}
                </button>
              </div>
            </Field>
            {keyStatus === 'valid' && <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-400">Key works.</p>}
            {keyStatus === 'invalid' && <p className="mt-1.5 text-xs text-red-700 dark:text-red-400">That key did not work. Check it and try again.</p>}
          </div>
          <div className="mt-8 flex gap-2">
            <button onClick={() => setStep(1)} disabled={saving} className={cx(buttonClass('secondary'), 'h-11 flex-1')}>
              Back
            </button>
            <button
              onClick={() => finish(true)}
              disabled={saving || (!!apiKey.trim() && keyStatus === 'invalid')}
              className={cx(buttonClass('primary'), 'h-11 flex-1')}
            >
              {saving ? 'Saving…' : apiKey.trim() ? 'Save and finish' : 'Skip and finish'}
            </button>
          </div>
        </>
      )}
    </AuthShell>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<AuthShell title="Setting up…">{null}</AuthShell>}>
      <OnboardingContent />
    </Suspense>
  );
}
