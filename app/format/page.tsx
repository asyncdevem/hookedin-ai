'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ScheduleModal from '@/components/ScheduleModal';
import { formatSelection, FormatStyle, applyUnicodeFormat } from '@/lib/unicode-formatter';
import { 
  Bold, 
  Italic, 
  Strikethrough, 
  Smile, 
  Undo, 
  Redo, 
  Eraser,
  List,
  ListOrdered,
  Type,
  Monitor,
  Smartphone,
  Copy,
  Check,
  Save,
  Share2,
  AlertCircle,
  Calendar
} from 'lucide-react';

function FormatPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [content, setContent] = useState('');
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isMobilePreview, setIsMobilePreview] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isPaidUser, setIsPaidUser] = useState(false);
  const [isPostingLinkedIn, setIsPostingLinkedIn] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [userProfile, setUserProfile] = useState<{ name?: string; avatar?: string } | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (token && userStr) {
      setIsAuthenticated(true);
      try {
        const user = JSON.parse(userStr);
        setIsPaidUser(user.isPaid || user.subscriptionTier !== 'free');
        setUserProfile({
          name: user.name || 'Your Profile',
          avatar: user.avatar,
        });
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }

    const urlContent = searchParams.get('content');
    if (urlContent) {
      const decoded = decodeURIComponent(urlContent);
      setContent(decoded);
      setHistory([decoded]);
      setHistoryIndex(0);
    } else {
      const savedContent = localStorage.getItem('formatContent');
      if (savedContent) {
        setContent(savedContent);
        setHistory([savedContent]);
        setHistoryIndex(0);
        localStorage.removeItem('formatContent');
      }
    }

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.emoji-picker-container')) {
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [searchParams]);

  const updateContent = (newContent: string) => {
    setContent(newContent);
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newContent);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const undo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setContent(history[historyIndex - 1]);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setContent(history[historyIndex + 1]);
    }
  };

  const applyFormat = (style: FormatStyle) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const result = formatSelection(content, start, end, style);
    updateContent(result.newText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(result.newStart, result.newEnd);
    }, 0);
  };

  const insertEmoji = (emoji: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const newContent = content.slice(0, start) + emoji + content.slice(start);
    updateContent(newContent);
    
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + emoji.length, start + emoji.length);
    }, 0);
    
    setShowEmojiPicker(false);
  };

  const insertBulletList = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.slice(start, end);
    
    const lines = selected ? selected.split('\n') : [''];
    const bulletList = lines.map(line => line.trim() ? `• ${line.trim()}` : '• ').join('\n');
    
    const newContent = content.slice(0, start) + bulletList + content.slice(end);
    updateContent(newContent);
  };

  const insertNumberedList = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.slice(start, end);
    
    const lines = selected ? selected.split('\n') : [''];
    const numberedList = lines.map((line, i) => line.trim() ? `${i + 1}. ${line.trim()}` : `${i + 1}. `).join('\n');
    
    const newContent = content.slice(0, start) + numberedList + content.slice(end);
    updateContent(newContent);
  };

  const emojiCategories = {
    'Popular': ['🔥', '🚀', '💡', '📈', '✨', '🎯', '👇', '👉', '✅', '❌', '👏', '🧠', '💼', '📌'],
    'Smiles': ['😀', '😄', '😎', '🤩', '🤔', '🙌', '🤝', '💪', '🎉', '🏆', '⭐', '💯'],
  };

  const convertMarkdownToUnicode = (text: string) => {
    let converted = text;
    converted = converted.replace(/\*\*(.+?)\*\*/g, (_, c) => applyUnicodeFormat(c, 'bold'));
    converted = converted.replace(/__(.+?)__/g, (_, c) => applyUnicodeFormat(c, 'bold'));
    converted = converted.replace(/\*(.+?)\*/g, (_, c) => applyUnicodeFormat(c, 'italic'));
    converted = converted.replace(/_(.+?)_/g, (_, c) => applyUnicodeFormat(c, 'italic'));
    converted = converted.replace(/~~(.+?)~~/g, (_, c) => applyUnicodeFormat(c, 'strikethrough'));
    return converted;
  };

  const handleCopy = async () => {
    const unicodeText = convertMarkdownToUnicode(content);
    await navigator.clipboard.writeText(unicodeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async () => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }

    const token = localStorage.getItem('token');
    const topic = searchParams.get('topic') || 'Formatted Post';

    try {
      const response = await fetch('/api/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: topic.slice(0, 100),
          rawContent: content,
          formattedContent: convertMarkdownToUnicode(content),
          postType: 'formatted',
          tone: 'custom',
        }),
      });

      if (response.ok) {
        setSuccessMessage('Draft saved to dashboard successfully!');
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        setError('Failed to save draft');
      }
    } catch {
      setError('Network error while saving post');
    }
  };

  const handlePostToLinkedIn = async () => {
    if (!content.trim()) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }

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
          content: convertMarkdownToUnicode(content),
          visibility: 'PUBLIC',
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to post to LinkedIn. Please ensure your LinkedIn account is connected.');
        return;
      }

      setSuccessMessage('🎉 Successfully published to your LinkedIn profile!');
    } catch {
      setError('Network error while publishing to LinkedIn');
    } finally {
      setIsPostingLinkedIn(false);
    }
  };

  return (
    <>
      <Header />
      <main className="min-h-screen bg-white dark:bg-[#0b0f17] pt-24 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          {/* Top Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                  <Type className="w-6 h-6 text-[#0a66c2]" />
                  LinkedIn Post Formatter
                </h1>
                <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                  FREE
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Format your draft with Unicode bold, italics, spacing, and bullet points ready to copy or publish.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCopy}
                disabled={!content.trim()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors disabled:opacity-50"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                <span>{copied ? 'Copied Unicode!' : 'Copy to Clipboard'}</span>
              </button>

              {isAuthenticated && (
                <>
                  <button
                    onClick={handleSave}
                    disabled={!content.trim()}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors disabled:opacity-50"
                  >
                    <Save className="w-4 h-4 text-purple-600" />
                    <span>Save Draft</span>
                  </button>

                  <button
                    onClick={() => setIsScheduleModalOpen(true)}
                    disabled={!content.trim()}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/30 text-purple-600 text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Schedule</span>
                  </button>
                </>
              )}

              <button
                onClick={handlePostToLinkedIn}
                disabled={!content.trim() || isPostingLinkedIn}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0a66c2] hover:bg-[#004182] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
              >
                {isPostingLinkedIn ? (
                  <div className="spinner spinner-sm text-white" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
                <span>Post to LinkedIn</span>
              </button>
            </div>
          </div>

          {/* Feedback messages */}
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

          {/* Workspace Grid */}
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left Editor */}
            <div className="lg:col-span-6 space-y-3">
              <div className="bg-white dark:bg-[#161f30] rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => applyFormat('bold')}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
                      title="Bold (Unicode)"
                    >
                      <Bold className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyFormat('italic')}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
                      title="Italic (Unicode)"
                    >
                      <Italic className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyFormat('strikethrough')}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
                      title="Strikethrough"
                    >
                      <Strikethrough className="w-4 h-4" />
                    </button>
                    <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1"></span>
                    <button
                      type="button"
                      onClick={insertBulletList}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
                      title="Bullet List"
                    >
                      <List className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={insertNumberedList}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
                      title="Numbered List"
                    >
                      <ListOrdered className="w-4 h-4" />
                    </button>

                    {/* Emoji dropdown */}
                    <div className="relative emoji-picker-container">
                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-500 transition-colors"
                        title="Insert Emoji"
                      >
                        <Smile className="w-4 h-4" />
                      </button>

                      {showEmojiPicker && (
                        <div className="absolute left-0 mt-2 p-3 w-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-100">
                          {Object.entries(emojiCategories).map(([category, emojis]) => (
                            <div key={category} className="mb-2 last:mb-0">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{category}</div>
                              <div className="grid grid-cols-6 gap-1">
                                {emojis.map((emoji) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => insertEmoji(emoji)}
                                    className="w-8 h-8 flex items-center justify-center text-sm rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={undo}
                      disabled={historyIndex <= 0}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-30"
                      title="Undo"
                    >
                      <Undo className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={redo}
                      disabled={historyIndex >= history.length - 1}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-30"
                      title="Redo"
                    >
                      <Redo className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateContent('')}
                      className="p-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-500"
                      title="Clear Text"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Textarea */}
                <textarea
                  ref={textareaRef}
                  value={content}
                  onChange={(e) => updateContent(e.target.value)}
                  placeholder="Paste or write your LinkedIn post here...&#10;&#10;Tip: Highlight any text and click Bold or Italic above to apply LinkedIn Unicode formatting."
                  className="w-full h-96 p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border-0 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none resize-none leading-relaxed"
                />

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span>{content.length} characters (Max 3,000)</span>
                  <span>{content.split(/\s+/).filter(Boolean).length} words</span>
                </div>
              </div>
            </div>

            {/* Right Preview */}
            <div className="lg:col-span-6 space-y-3">
              <div className="bg-white dark:bg-[#161f30] rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#0a66c2]"></span>
                    <h2 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Live Feed Preview
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                    <button
                      onClick={() => setIsMobilePreview(false)}
                      className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 ${
                        !isMobilePreview
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      <Monitor className="w-3.5 h-3.5" />
                      <span>Desktop</span>
                    </button>
                    <button
                      onClick={() => setIsMobilePreview(true)}
                      className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 ${
                        isMobilePreview
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Mobile</span>
                    </button>
                  </div>
                </div>

                <div className={`mx-auto transition-all ${isMobilePreview ? 'max-w-xs' : 'w-full'}`}>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 bg-white dark:bg-[#111827] shadow-xs space-y-3">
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

                    {content.trim() ? (
                      <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed linkedin-text">
                        {content}
                      </div>
                    ) : (
                      <div className="py-12 text-center text-slate-400 text-xs">
                        Start typing on the left to preview your post in the LinkedIn feed.
                      </div>
                    )}
                  </div>
                </div>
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
        initialContent={content}
      />

      <Footer />
    </>
  );
}

export default function FormatPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="spinner spinner-lg text-[#0a66c2]" />
      </div>
    }>
      <FormatPageContent />
    </Suspense>
  );
}
