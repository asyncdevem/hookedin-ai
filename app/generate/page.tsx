'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import SchedulePostModal from '@/components/SchedulePostModal';
import { Calendar } from 'lucide-react';

const POST_TYPES = ['educational', 'story', 'opinion', 'hook-based'] as const;
const TONES = ['professional', 'conversational', 'bold', 'storytelling'] as const;
const LENGTHS = ['short', 'medium', 'long'] as const;

export default function GeneratePage() {
  const router = useRouter();
  const [topic, setTopic] = useState('');
  const [postType, setPostType] = useState<typeof POST_TYPES[number]>('educational');
  const [tone, setTone] = useState<typeof TONES[number]>('professional');
  const [length, setLength] = useState<typeof LENGTHS[number]>('medium');
  const [generating, setGenerating] = useState(false);
  const [rawContent, setRawContent] = useState('');
  const [formattedContent, setFormattedContent] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [isPaidUser, setIsPaidUser] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    // Check subscription status
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        const paid = user.isPaid || user.subscriptionTier !== 'free';
        setIsPaidUser(paid);
        
        if (!paid) {
          setShowPaywall(true);
        }
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
    
    setIsCheckingAuth(false);
  }, [router]);

  const renderMarkdown = (text: string) => {
    // Convert markdown to HTML-like structure
    let rendered = text;
    
    // Bold: **text** or __text__
    rendered = rendered.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    rendered = rendered.replace(/__(.+?)__/g, '<strong>$1</strong>');
    
    // Italic: *text* or _text_
    rendered = rendered.replace(/\*(.+?)\*/g, '<em>$1</em>');
    rendered = rendered.replace(/_(.+?)_/g, '<em>$1</em>');
    
    // Strikethrough: ~~text~~
    rendered = rendered.replace(/~~(.+?)~~/g, '<del>$1</del>');
    
    // Headers: # Header
    rendered = rendered.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    rendered = rendered.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    rendered = rendered.replace(/^# (.+)$/gm, '<h1>$1</h1>');
    
    return rendered;
  };

  const handleGenerate = async () => {
    if (!topic.trim()) return;

    // Check if user has paid subscription
    if (!isPaidUser) {
      setShowPaywall(true);
      return;
    }

    setGenerating(true);
    setError('');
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
        setError(data.error || 'Generation failed');
        setGenerating(false);
        return;
      }

      setRawContent(data.rawContent);
      setFormattedContent(data.formattedContent);
    } catch {
      setError('Something went wrong');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    // Convert markdown to unicode before copying
    const convertMarkdownToUnicode = (text: string): string => {
      let converted = text;
      
      // Bold: **text** -> Unicode bold (Mathematical Bold)
      converted = converted.replace(/\*\*(.+?)\*\*/g, (_, content) => {
        return content.split('').map((char: string) => {
          const code = char.charCodeAt(0);
          // A-Z: 0x1D400 - 0x1D419
          if (code >= 65 && code <= 90) return String.fromCodePoint(0x1D400 + (code - 65));
          // a-z: 0x1D41A - 0x1D433
          if (code >= 97 && code <= 122) return String.fromCodePoint(0x1D41A + (code - 97));
          // 0-9: 0x1D7CE - 0x1D7D7
          if (code >= 48 && code <= 57) return String.fromCodePoint(0x1D7CE + (code - 48));
          return char;
        }).join('');
      });
      
      // Italic: *text* -> Unicode italic (Mathematical Italic)
      converted = converted.replace(/\*(.+?)\*/g, (_, content) => {
        return content.split('').map((char: string) => {
          const code = char.charCodeAt(0);
          // A-Z: 0x1D434 - 0x1D44D
          if (code >= 65 && code <= 90) return String.fromCodePoint(0x1D434 + (code - 65));
          // a-z: 0x1D44E - 0x1D467
          if (code >= 97 && code <= 122) return String.fromCodePoint(0x1D44E + (code - 97));
          return char;
        }).join('');
      });
      
      // Strikethrough: ~~text~~ -> Unicode strikethrough
      converted = converted.replace(/~~(.+?)~~/g, (_, content) => {
        return content.split('').map((char: string) => char + '\u0336').join('');
      });
      
      return converted;
    };

    // Use rawContent instead of formattedContent to get the original text with markdown
    const unicodeText = convertMarkdownToUnicode(rawContent || formattedContent);
    await navigator.clipboard.writeText(unicodeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async () => {
    const token = localStorage.getItem('token');

    try {
      await fetch('/api/posts', {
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

      router.push('/dashboard');
    } catch {
      setError('Failed to save post');
    }
  };

  const handleFormat = () => {
    localStorage.setItem('formatContent', formattedContent);
    router.push(`/format?topic=${encodeURIComponent(topic)}`);
  };

  const handleSchedule = async (scheduledFor: Date) => {
    if (!formattedContent.trim()) {
      throw new Error('Please generate content before scheduling');
    }

    const token = localStorage.getItem('token');

    const response = await fetch('/api/schedule/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        postContent: formattedContent,
        scheduledFor: scheduledFor.toISOString(),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 403) {
        setShowPaywall(true);
        throw new Error('This feature requires a Pro subscription');
      }
      throw new Error(data.error || 'Failed to schedule post');
    }

    // Redirect to dashboard
    router.push('/dashboard?tab=scheduled');
  };

  const handleScheduleClick = () => {
    if (!formattedContent.trim()) {
      setError('Please generate content before scheduling');
      return;
    }
    setShowScheduleModal(true);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      {/* Paywall Modal */}
      {showPaywall && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#252540] rounded-xl p-8 max-w-lg w-full shadow-2xl">
            <div className="text-center mb-6">
              <div className="w-20 h-20 bg-gradient-to-br from-[#22AEAF] to-[#2B2B6F] rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-4xl">🚀</span>
              </div>
              <h3 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-3">
                Unlock AI Generation
              </h3>
              <p className="text-[#74739E] dark:text-[#9493b8] text-lg">
                Upgrade to Pro to access AI-powered LinkedIn post generation and save unlimited drafts.
              </p>
            </div>

            <div className="bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg p-6 mb-6">
              <div className="text-center mb-4">
                <div className="text-4xl font-bold text-[#2B2B6F] dark:text-white mb-1">
                  $19<span className="text-xl text-[#74739E] dark:text-[#9493b8]">/month</span>
                </div>
                <div className="text-sm text-[#74739E] dark:text-[#9493b8]">Pro Plan</div>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3 text-sm">
                  <span className="text-green-500 text-lg">✓</span>
                  <span className="text-[#2B2B6F] dark:text-white">
                    <strong>Unlimited AI Generation</strong> - Create engaging posts instantly
                  </span>
                </div>
                <div className="flex items-start gap-3 text-sm">
                  <span className="text-green-500 text-lg">✓</span>
                  <span className="text-[#2B2B6F] dark:text-white">
                    <strong>Save Unlimited Drafts</strong> - Never lose your work
                  </span>
                </div>
                <div className="flex items-start gap-3 text-sm">
                  <span className="text-green-500 text-lg">✓</span>
                  <span className="text-[#2B2B6F] dark:text-white">
                    <strong>Advanced Formatting</strong> - Stand out with unique styles
                  </span>
                </div>
                <div className="flex items-start gap-3 text-sm">
                  <span className="text-green-500 text-lg">✓</span>
                  <span className="text-[#2B2B6F] dark:text-white">
                    <strong>Priority Support</strong> - Get help when you need it
                  </span>
                </div>
                <div className="flex items-start gap-3 text-sm">
                  <span className="text-green-500 text-lg">✓</span>
                  <span className="text-[#2B2B6F] dark:text-white">
                    <strong>Custom Tone & Style</strong> - Match your brand voice
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => router.push('/dashboard')}
                className="flex-1 px-4 py-3 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all font-medium"
              >
                Back to Dashboard
              </button>
              <Link
                href="/upgrade"
                className="flex-1 px-4 py-3 bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white rounded-lg hover:shadow-lg transition-all font-medium text-center"
              >
                Upgrade to Pro
              </Link>
            </div>

            <div className="mt-4 text-center">
              <Link href="/format" className="text-sm text-[#22AEAF] hover:underline">
                Try our free formatting tool instead →
              </Link>
            </div>
          </div>
        </div>
      )}

      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/dashboard" className="text-2xl font-bold text-[#2B2B6F] dark:text-white">HookedIn</Link>
          <Link href="/dashboard" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
            Back to Dashboard
          </Link>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <h2 className="text-3xl font-bold mb-8 text-[#2B2B6F] dark:text-white">Generate LinkedIn Post</h2>

        <div className="grid lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">Topic / Idea</label>
              <textarea
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="What do you want to write about?"
                rows={3}
                className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] focus:border-transparent transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">Post Type</label>
              <div className="grid grid-cols-2 gap-2">
                {POST_TYPES.map((type) => (
                  <button
                    key={type}
                    onClick={() => setPostType(type)}
                    className={`p-3 border rounded-lg text-sm capitalize transition-all ${
                      postType === type
                        ? 'border-[#22AEAF] bg-[#22AEAF]/10 text-[#2B2B6F] dark:text-white shadow-md'
                        : 'border-[#74739E]/30 hover:border-[#22AEAF]/50 text-[#2B2B6F] dark:text-white'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">Tone</label>
              <div className="grid grid-cols-2 gap-2">
                {TONES.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTone(t)}
                    className={`p-3 border rounded-lg text-sm capitalize transition-all ${
                      tone === t
                        ? 'border-[#22AEAF] bg-[#22AEAF]/10 text-[#2B2B6F] dark:text-white shadow-md'
                        : 'border-[#74739E]/30 hover:border-[#22AEAF]/50 text-[#2B2B6F] dark:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">Length</label>
              <div className="grid grid-cols-3 gap-2">
                {LENGTHS.map((l) => (
                  <button
                    key={l}
                    onClick={() => setLength(l)}
                    className={`p-3 border rounded-lg text-sm capitalize transition-all ${
                      length === l
                        ? 'border-[#22AEAF] bg-[#22AEAF]/10 text-[#2B2B6F] dark:text-white shadow-md'
                        : 'border-[#74739E]/30 hover:border-[#22AEAF]/50 text-[#2B2B6F] dark:text-white'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm border border-red-200 dark:border-red-800">
                {error}
              </div>
            )}

            <button
              onClick={handleGenerate}
              disabled={!topic.trim() || generating}
              className="w-full py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
            >
              {generating ? (
                <>
                  <div className="loader" style={{ width: '20px', height: '20px' }}></div>
                  <span>Generating...</span>
                </>
              ) : (
                'Generate Post'
              )}
            </button>
          </div>

          <div>
            <div className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg min-h-[400px] border border-[#74739E]/10 relative">
              {generating && (
                <div className="absolute inset-0 bg-white/80 dark:bg-[#252540]/80 backdrop-blur-sm rounded-xl flex items-center justify-center z-10">
                  <div className="text-center">
                    <div className="loader mx-auto mb-4"></div>
                    <p className="text-[#2B2B6F] dark:text-white font-medium">Generating your post...</p>
                  </div>
                </div>
              )}
              
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-[#2B2B6F] dark:text-white">Preview</h3>
                {formattedContent && (
                  <div className="flex gap-2">
                    <button
                      onClick={handleFormat}
                      className="px-4 py-2 text-sm bg-[#2B2B6F] text-white rounded-lg hover:bg-[#1f1f52] transition-all shadow-sm hover:shadow-md"
                    >
                      Format
                    </button>
                    <button
                      onClick={handleCopy}
                      className="px-4 py-2 text-sm border border-[#74739E]/30 rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white transition-all"
                    >
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                    <button
                      onClick={handleScheduleClick}
                      className="px-4 py-2 text-sm bg-[#0A66C2] text-white rounded-lg hover:bg-[#004182] transition-all shadow-sm hover:shadow-md flex items-center gap-2"
                    >
                      <Calendar size={16} />
                      Schedule
                    </button>
                    <button
                      onClick={handleSave}
                      className="px-4 py-2 text-sm bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-sm hover:shadow-md"
                    >
                      Save Draft
                    </button>
                  </div>
                )}
              </div>

              {/* Schedule Modal */}
              <SchedulePostModal
                isOpen={showScheduleModal}
                onClose={() => setShowScheduleModal(false)}
                postContent={formattedContent}
                onSchedule={handleSchedule}
              />

              {formattedContent ? (
                <div className="prose dark:prose-invert max-w-none">
                  <div 
                    className="whitespace-pre-wrap text-sm font-sans text-[#2B2B6F] dark:text-white leading-relaxed p-4 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg border border-[#74739E]/20 markdown-content"
                    dangerouslySetInnerHTML={{ __html: renderMarkdown(formattedContent) }}
                  />
                  <div className="mt-4 text-xs text-[#74739E] dark:text-[#9493b8]">
                    {formattedContent.length} characters
                  </div>
                </div>
              ) : (
                <div className="text-center text-[#74739E] dark:text-[#9493b8] py-12">
                  Your generated post will appear here
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
