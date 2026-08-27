'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ScheduleModal from '@/components/ScheduleModal';
import { Sparkles, Copy, Check, Save, Share2, Type, AlertCircle, Zap, ShieldAlert, Calendar } from 'lucide-react';

const POST_TYPES = [
  { id: 'educational', label: 'Educational', desc: 'Step-by-step guides & frameworks' },
  { id: 'story', label: 'Storytelling', desc: 'Personal journey & takeaways' },
  { id: 'opinion', label: 'Thought Leader', desc: 'Bold takes & industry insights' },
  { id: 'hook-based', label: 'Viral Hook', desc: 'Curiosity-gap formats' },
] as const;

const TONES = [
  { id: 'professional', label: 'Professional' },
  { id: 'conversational', label: 'Conversational' },
  { id: 'bold', label: 'Direct & Bold' },
  { id: 'storytelling', label: 'Narrative' },
] as const;

const LENGTHS = [
  { id: 'short', label: 'Short (<150 words)', credits: 1 },
  { id: 'medium', label: 'Medium (150-300 words)', credits: 1 },
  { id: 'long', label: 'Long Form (300-600 words)', credits: 2 },
] as const;

export default function GeneratePage() {
  const router = useRouter();
  const [topic, setTopic] = useState('');
  const [postType, setPostType] = useState<string>('educational');
  const [tone, setTone] = useState<string>('professional');
  const [length, setLength] = useState<string>('medium');
  const [generating, setGenerating] = useState(false);
  const [rawContent, setRawContent] = useState('');
  const [formattedContent, setFormattedContent] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [isPaidUser, setIsPaidUser] = useState(false);
  const [creditsRemaining, setCreditsRemaining] = useState<number>(0);
  const [showPaywall, setShowPaywall] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isPostingLinkedIn, setIsPostingLinkedIn] = useState(false);
  const [userProfile, setUserProfile] = useState<{ name?: string; avatar?: string } | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        const paid = user.isPaid || user.subscriptionTier !== 'free';
        setIsPaidUser(paid);
        setCreditsRemaining(user.creditsRemaining ?? 0);
        setUserProfile({
          name: user.name || 'Your Profile',
          avatar: user.avatar,
        });

        if (!paid && (user.creditsRemaining ?? 0) <= 0) {
          setShowPaywall(true);
        }
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
    
    setIsCheckingAuth(false);
  }, [router]);

  const handleGenerate = async () => {
    if (!topic.trim()) return;

    if (!isPaidUser && creditsRemaining <= 0) {
      setShowPaywall(true);
      return;
    }

    setGenerating(true);
    setError('');
    setSuccessMessage('');
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ topic, postType, tone, length }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 403) {
          setShowPaywall(true);
          return;
        }
        setError(data.error || 'Generation failed. Please try again.');
        setGenerating(false);
        return;
      }

      setRawContent(data.rawContent);
      setFormattedContent(data.formattedContent);
      if (typeof data.creditsRemaining === 'number') {
        setCreditsRemaining(data.creditsRemaining);
      }
    } catch {
      setError('Something went wrong. Please check your network and try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(formattedContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: topic.slice(0, 100),
          rawContent,
          formattedContent,
          postType,
          tone,
        }),
      });

      if (res.ok) {
        setSuccessMessage('Draft saved to dashboard successfully!');
        setTimeout(() => setSuccessMessage(''), 3000);
      }
    } catch {
      setError('Failed to save draft');
    }
  };

  const handlePostToLinkedIn = async () => {
    if (!formattedContent.trim()) return;
    setIsPostingLinkedIn(true);
    setError('');
    setSuccessMessage('');
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/linkedin/post', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          content: formattedContent,
          visibility: 'PUBLIC',
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to post to LinkedIn. Ensure your account is connected.');
        return;
      }

      setSuccessMessage('🎉 Successfully published to your LinkedIn profile!');
    } catch {
      setError('Network error while communicating with LinkedIn');
    } finally {
      setIsPostingLinkedIn(false);
    }
  };

  const handleOpenInFormatter = () => {
    localStorage.setItem('formatContent', formattedContent);
    router.push(`/format?topic=${encodeURIComponent(topic)}`);
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0b0f17]">
        <div className="spinner spinner-lg text-[#0a66c2]"></div>
      </div>
    );
  }

  return (
    <>
      <Header />
      <main className="min-h-screen bg-white dark:bg-[#0b0f17] pt-24 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          {/* Top Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <Sparkles className="w-6 h-6 text-[#0a66c2]" />
                AI Creator Studio
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Prompt Google Gemini AI to draft high-engagement LinkedIn posts formatted for reach.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span>{creditsRemaining} Credits Remaining</span>
              </div>
              {!isPaidUser && (
                <Link
                  href="/upgrade"
                  className="px-3 py-1.5 text-xs font-semibold bg-[#0a66c2] hover:bg-[#004182] text-white rounded-lg transition-colors"
                >
                  Upgrade
                </Link>
              )}
            </div>
          </div>

          {/* Feedback Messages */}
          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 flex-shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Studio Grid */}
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left Form: Controls */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-[#161f30] rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
                {/* Topic */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Topic / Concept Prompt
                  </label>
                  <textarea
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. 5 lessons from building a SaaS product to $10k MRR, or why most job seekers fail at networking..."
                    className="w-full h-28 p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#0a66c2] resize-none"
                  />
                </div>

                {/* Style */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Post Style
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {POST_TYPES.map((type) => (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => setPostType(type.id)}
                        className={`p-2.5 text-left rounded-lg border text-xs transition-colors ${
                          postType === type.id
                            ? 'border-[#0a66c2] bg-blue-50/70 dark:bg-blue-950/60 text-[#0a66c2] font-semibold'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-850'
                        }`}
                      >
                        <div className="font-semibold text-xs">{type.label}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal truncate mt-0.5">{type.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tone */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Tone of Voice
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {TONES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTone(t.id)}
                        className={`px-3 py-1.5 text-center rounded-lg border text-xs font-medium transition-colors ${
                          tone === t.id
                            ? 'border-slate-900 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Length */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Length
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {LENGTHS.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setLength(l.id)}
                        className={`p-2 text-center rounded-lg border text-xs transition-colors ${
                          length === l.id
                            ? 'border-[#0a66c2] bg-blue-50 dark:bg-blue-950/60 text-[#0a66c2] font-semibold'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="font-semibold capitalize text-xs">{l.id}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">{l.credits} credit</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Generate Button */}
                <button
                  onClick={handleGenerate}
                  disabled={generating || !topic.trim()}
                  className="w-full py-3 px-4 rounded-xl font-bold text-xs bg-[#0a66c2] hover:bg-[#004182] text-white shadow-xs disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
                >
                  {generating ? (
                    <>
                      <div className="spinner spinner-sm text-white" />
                      <span>Generating with Gemini AI...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Generate LinkedIn Post</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Form: Preview */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white dark:bg-[#161f30] rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#0a66c2]"></span>
                    <h2 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      LinkedIn Preview
                    </h2>
                  </div>
                  {formattedContent && (
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {formattedContent.length} chars • ~{formattedContent.split(/\s+/).filter(Boolean).length} words
                    </div>
                  )}
                </div>

                {formattedContent ? (
                  <div className="space-y-4">
                    {/* LinkedIn Feed Card */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 bg-white dark:bg-[#111827] space-y-3 shadow-xs">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
                          {userProfile?.name?.charAt(0) || 'U'}
                        </div>
                        <div>
                          <div className="font-bold text-xs text-slate-900 dark:text-white">
                            {userProfile?.name || 'Your Profile'}
                          </div>
                          <div className="text-[11px] text-slate-400">Personal LinkedIn Post • Now • 🌐 Public</div>
                        </div>
                      </div>

                      <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed linkedin-text">
                        {formattedContent}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                      <button
                        onClick={handleCopy}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                        <span>{copied ? 'Copied!' : 'Copy'}</span>
                      </button>

                      <button
                        onClick={handleOpenInFormatter}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Type className="w-3.5 h-3.5 text-[#0a66c2]" />
                        <span>Format</span>
                      </button>

                      <button
                        onClick={handleSave}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Save className="w-3.5 h-3.5 text-purple-600" />
                        <span>Save Draft</span>
                      </button>

                      <button
                        onClick={() => setIsScheduleModalOpen(true)}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/30 text-purple-600 text-xs font-bold transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Schedule</span>
                      </button>

                      <button
                        onClick={handlePostToLinkedIn}
                        disabled={isPostingLinkedIn}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0a66c2] hover:bg-[#004182] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
                      >
                        {isPostingLinkedIn ? (
                          <div className="spinner spinner-sm text-white" />
                        ) : (
                          <Share2 className="w-3.5 h-3.5" />
                        )}
                        <span>Post Now</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-16 text-center text-slate-400 dark:text-slate-500 space-y-2">
                    <Sparkles className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Ready to create</p>
                    <p className="text-[11px] max-w-xs mx-auto text-slate-400">
                      Enter your topic on the left and click generate to preview your post.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Schedule Modal */}
      <ScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        onSuccess={() => {
          setSuccessMessage('✅ Post scheduled successfully!');
          setIsScheduleModalOpen(false);
        }}
        initialContent={formattedContent}
      />

      {/* Paywall Modal */}
      {showPaywall && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-xl space-y-4">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Credits Needed</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                You have used your free generation credits. Upgrade to continue generating posts with AI.
              </p>
            </div>
            <div className="space-y-2 pt-2">
              <Link
                href="/upgrade"
                className="w-full py-2.5 text-center block rounded-xl font-bold text-xs bg-[#0a66c2] hover:bg-[#004182] text-white shadow-xs"
              >
                Upgrade to Pro Plan
              </Link>
              <button
                onClick={() => setShowPaywall(false)}
                className="w-full py-2 text-center text-xs font-semibold text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </>
  );
}
