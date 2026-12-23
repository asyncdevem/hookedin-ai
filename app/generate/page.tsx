'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import ScheduleModal from '@/components/ScheduleModal';
import { Copy, Check, Save, Send, Type, Calendar, RotateCcw, Globe } from 'lucide-react';
import { Modal, Notice, buttonClass, cx } from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';

const POST_TYPES = [
  { id: 'educational', label: 'Educational', desc: 'Steps, frameworks, how-tos' },
  { id: 'story', label: 'Story', desc: 'A personal moment and the lesson' },
  { id: 'opinion', label: 'Opinion', desc: 'A clear take on your industry' },
  { id: 'hook-based', label: 'Hook first', desc: 'Strong opening, short lines' },
] as const;

const TONES = [
  { id: 'professional', label: 'Professional' },
  { id: 'conversational', label: 'Conversational' },
  { id: 'bold', label: 'Direct' },
  { id: 'storytelling', label: 'Narrative' },
] as const;

const LENGTHS = [
  { id: 'short', label: 'Short', hint: 'Under 150 words', credits: 1 },
  { id: 'medium', label: 'Medium', hint: '150–300 words', credits: 1 },
  { id: 'long', label: 'Long', hint: '300–600 words', credits: 2 },
] as const;

type LengthId = (typeof LENGTHS)[number]['id'];

const TOPIC_MAX = 2000;

function updateCachedCredits(credits: number) {
  try {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    localStorage.setItem('user', JSON.stringify({ ...user, creditsRemaining: credits }));
  } catch {
    // Ignore malformed cache
  }
}

export default function GeneratePage() {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const [topic, setTopic] = useState('');
  const [postType, setPostType] = useState<string>('educational');
  const [tone, setTone] = useState<string>('professional');
  const [length, setLength] = useState<LengthId>('medium');
  const [generating, setGenerating] = useState(false);
  const [rawContent, setRawContent] = useState('');
  const [formattedContent, setFormattedContent] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [tier, setTier] = useState('free');
  const [creditsRemaining, setCreditsRemaining] = useState<number>(0);
  const [paywall, setPaywall] = useState<{ title: string; body: string } | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [userProfile, setUserProfile] = useState<{ name?: string; avatar?: string } | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      setTier(user.subscriptionTier || 'free');
      setCreditsRemaining(user.creditsRemaining ?? 0);
      setUserProfile({ name: user.name || 'You', avatar: user.avatar });
    } catch {
      // Ignore malformed cache
    }
    // Prefill from Ideas (/generate?topic=...)
    const prefill = new URLSearchParams(window.location.search).get('topic');
    if (prefill) setTopic(prefill.slice(0, TOPIC_MAX));
    setIsCheckingAuth(false);
  }, [router]);

  const isByok = tier === 'byok';
  const cost = isByok ? 0 : LENGTHS.find((l) => l.id === length)!.credits;
  const notEnoughCredits = !isByok && creditsRemaining < cost;
  const wordCount = formattedContent.split(/\s+/).filter(Boolean).length;

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    if (notEnoughCredits) {
      setPaywall({
        title: 'You are out of credits',
        body:
          tier === 'free'
            ? 'You have used your free AI posts. Upgrade to keep generating. Formatting stays free.'
            : `This post needs ${cost} credit${cost === 1 ? '' : 's'}. Add credits or upgrade your plan.`,
      });
      return;
    }

    setGenerating(true);
    setError('');
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ topic: topic.trim(), postType, tone, length }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 403) {
          setPaywall({
            title: data.code === 'plan_expired' ? 'Your plan has expired' : 'You are out of credits',
            body: data.error || 'Upgrade to keep generating posts.',
          });
          if (typeof data.creditsRemaining === 'number') setCreditsRemaining(data.creditsRemaining);
          return;
        }
        setError(data.error || 'Generation failed. Please try again.');
        return;
      }

      setRawContent(data.rawContent);
      setFormattedContent(data.formattedContent);
      if (typeof data.creditsRemaining === 'number') {
        setCreditsRemaining(data.creditsRemaining);
        updateCachedCredits(data.creditsRemaining);
      }
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('Could not copy to clipboard', 'error');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: topic.slice(0, 100), rawContent, formattedContent, postType, tone }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.upgradeUrl) {
        setPaywall({ title: 'Drafts are on paid plans', body: data.error || 'Upgrade to save drafts.' });
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Could not save the draft');
      toast('Draft saved to your dashboard');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save the draft', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    const ok = await confirm({
      title: 'Publish to LinkedIn now?',
      description: 'The post goes live publicly on your primary LinkedIn profile straight away.',
      confirmLabel: 'Publish now',
      tone: 'primary',
    });
    if (!ok) return;

    setPublishing(true);
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('/api/linkedin/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: formattedContent, visibility: 'PUBLIC' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.upgradeUrl) {
        setPaywall({ title: 'Publishing is on paid plans', body: 'Copy the post to LinkedIn yourself, or upgrade to publish and schedule from HookedIn.' });
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Could not publish. Check your LinkedIn connection in Settings.');
      toast(data.accountName ? `Published to ${data.accountName}'s LinkedIn` : 'Published to LinkedIn');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not publish', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleOpenInFormatter = () => {
    localStorage.setItem('formatContent', formattedContent);
    router.push(`/format?topic=${encodeURIComponent(topic)}`);
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0b0f17]">
        <span className="w-5 h-5 border-2 border-[#0a66c2] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const chip = (active: boolean) =>
    cx(
      'h-9 px-4 rounded-full border text-sm font-medium transition-colors',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2]',
      active
        ? 'bg-[#0a66c2] border-[#0a66c2] text-white'
        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#0a66c2] hover:text-[#0a66c2]'
    );

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">AI Studio</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Describe a topic and get a LinkedIn post written in your voice.{' '}
                <Link href="/settings" className="text-[#0a66c2] hover:underline">
                  Tune your voice
                </Link>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={cx(
                  'inline-flex items-center h-9 px-3 rounded-full border text-sm tabular-nums',
                  notEnoughCredits
                    ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                )}
              >
                {isByok ? 'Unlimited, own API key' : `${creditsRemaining} credit${creditsRemaining === 1 ? '' : 's'} left`}
              </span>
              {(tier === 'free' || notEnoughCredits) && (
                <Link href="/upgrade" className={buttonClass('primary')}>
                  Upgrade
                </Link>
              )}
            </div>
          </div>

          {error && (
            <div className="mb-4">
              <Notice tone="error" onDismiss={() => setError('')}>
                {error}
              </Notice>
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Controls */}
            <section className="lg:col-span-5 bg-white dark:bg-[#161f30] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-6" aria-label="Post settings">
              <div>
                <label htmlFor="topic" className="block mb-1.5 text-sm font-medium text-slate-900 dark:text-white">
                  What should the post be about?
                </label>
                <textarea
                  id="topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value.slice(0, TOPIC_MAX))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleGenerate();
                  }}
                  rows={5}
                  placeholder="e.g. Three things I learned hiring our first ten engineers"
                  className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0a66c2] focus:border-transparent resize-y"
                />
                <div className="mt-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Specific topics give better posts.</span>
                  <span className="tabular-nums">
                    {topic.length}/{TOPIC_MAX}
                  </span>
                </div>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-slate-900 dark:text-white">Format</legend>
                <div className="grid grid-cols-2 gap-2">
                  {POST_TYPES.map((type) => {
                    const active = postType === type.id;
                    return (
                      <button
                        key={type.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPostType(type.id)}
                        className={cx(
                          'p-3 text-left rounded-lg border transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2]',
                          active
                            ? 'border-[#0a66c2] bg-blue-50 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        )}
                      >
                        <div className={cx('text-sm font-medium', active ? 'text-[#0a66c2] dark:text-blue-300' : 'text-slate-900 dark:text-white')}>
                          {type.label}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{type.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-slate-900 dark:text-white">Tone</legend>
                <div className="flex flex-wrap gap-2">
                  {TONES.map((t) => (
                    <button key={t.id} type="button" aria-pressed={tone === t.id} onClick={() => setTone(t.id)} className={chip(tone === t.id)}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-slate-900 dark:text-white">Length</legend>
                <div className="grid grid-cols-3 gap-2">
                  {LENGTHS.map((l) => {
                    const active = length === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setLength(l.id)}
                        className={cx(
                          'p-2.5 rounded-lg border text-center transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2]',
                          active
                            ? 'border-[#0a66c2] bg-blue-50 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        )}
                      >
                        <div className={cx('text-sm font-medium', active ? 'text-[#0a66c2] dark:text-blue-300' : 'text-slate-900 dark:text-white')}>
                          {l.label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{l.hint}</div>
                        {!isByok && (
                          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {l.credits} credit{l.credits === 1 ? '' : 's'}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <button
                  onClick={handleGenerate}
                  disabled={generating || !topic.trim()}
                  className={cx(buttonClass('primary'), 'w-full h-11 text-sm')}
                >
                  {generating ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden />
                      Writing your post…
                    </>
                  ) : formattedContent ? (
                    <>
                      <RotateCcw className="w-4 h-4" aria-hidden />
                      Write another version
                    </>
                  ) : (
                    'Write post'
                  )}
                </button>
                <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                  {isByok ? 'Uses your Gemini API key.' : `Uses ${cost} credit${cost === 1 ? '' : 's'}. Ctrl + Enter to start.`}
                </p>
              </div>
            </section>

            {/* Preview */}
            <section className="lg:col-span-7 bg-white dark:bg-[#161f30] border border-slate-200 dark:border-slate-800 rounded-xl" aria-label="Preview" aria-busy={generating}>
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Preview</h2>
                {formattedContent && (
                  <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {wordCount} words · {formattedContent.length.toLocaleString()} / 3,000 characters
                  </span>
                )}
              </div>

              {generating && !formattedContent ? (
                <div className="p-5 space-y-3 animate-pulse" aria-hidden>
                  <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-3 w-5/6 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-3 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
                </div>
              ) : formattedContent ? (
                <div className="p-5">
                  <article className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                    <header className="flex items-center gap-3 mb-3">
                      {userProfile?.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={userProfile.avatar} alt="" className="w-10 h-10 rounded-full object-cover" />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center text-sm font-semibold">
                          {userProfile?.name?.charAt(0).toUpperCase() || 'Y'}
                        </span>
                      )}
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{userProfile?.name || 'You'}</div>
                        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          Now · <Globe className="w-3 h-3" aria-label="Public" />
                        </div>
                      </div>
                    </header>
                    <div className={cx('text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed linkedin-text', generating && 'opacity-50')}>
                      {formattedContent}
                    </div>
                  </article>

                  <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      <button onClick={handleCopy} className={buttonClass('secondary', 'sm')}>
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden /> : <Copy className="w-3.5 h-3.5" aria-hidden />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                      <button onClick={handleOpenInFormatter} className={buttonClass('secondary', 'sm')}>
                        <Type className="w-3.5 h-3.5" aria-hidden />
                        Edit in formatter
                      </button>
                      <button onClick={handleSave} disabled={saving} className={buttonClass('secondary', 'sm')}>
                        <Save className="w-3.5 h-3.5" aria-hidden />
                        {saving ? 'Saving…' : 'Save draft'}
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setIsScheduleModalOpen(true)} className={buttonClass('secondary', 'sm')}>
                        <Calendar className="w-3.5 h-3.5" aria-hidden />
                        Schedule
                      </button>
                      <button onClick={handlePublish} disabled={publishing} className={buttonClass('primary', 'sm')}>
                        <Send className="w-3.5 h-3.5" aria-hidden />
                        {publishing ? 'Publishing…' : 'Publish'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="px-6 py-12 text-center flex flex-col items-center">
                  <div className="mb-4 rounded-2xl bg-white p-2 border border-slate-100 dark:border-slate-700/60">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/assets/illustrations/img_ai_studio.jpg" alt="" className="w-44 h-32 object-contain mx-auto rounded-xl" />
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">Your post will appear here</p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Need a starting point?{' '}
                    <Link href="/ideas" className="text-[#0a66c2] hover:underline">
                      Browse ideas
                    </Link>
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      <ScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        onSuccess={() => {
          toast('Post scheduled');
          setIsScheduleModalOpen(false);
        }}
        initialContent={formattedContent}
      />

      {paywall && (
        <Modal
          title={paywall.title}
          description={paywall.body}
          onClose={() => setPaywall(null)}
          footer={
            <>
              <button onClick={() => setPaywall(null)} className={buttonClass('secondary')}>
                Not now
              </button>
              <Link href="/upgrade" className={buttonClass('primary')}>
                See plans
              </Link>
            </>
          }
        />
      )}
    </DashboardLayout>
  );
}
