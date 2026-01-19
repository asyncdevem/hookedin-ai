'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { formatSelection, FormatStyle, applyUnicodeFormat } from '@/lib/unicode-formatter';
import { 
  Bold, 
  Italic, 
  Underline, 
  Strikethrough, 
  Smile, 
  Image, 
  Globe, 
  Undo, 
  Redo, 
  Eraser,
  List,
  ListOrdered,
  AlignLeft,
  ThumbsUp,
  Heart,
  Type,
  Monitor,
  Smartphone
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
  const [showFontMenu, setShowFontMenu] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    // Get content from URL params or localStorage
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

    // Close font menu when clicking outside
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.font-menu-container')) {
        setShowFontMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [router, searchParams]);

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

  const insertEmoji = () => {
    const emoji = prompt('Enter emoji:');
    if (!emoji) return;
    
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const newContent = content.slice(0, start) + emoji + content.slice(start);
    updateContent(newContent);
    
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + emoji.length, start + emoji.length);
    }, 0);
  };

  const insertBulletList = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.slice(start, end);
    
    const lines = selected.split('\n');
    const bulletList = lines.map(line => line.trim() ? `• ${line.trim()}` : line).join('\n');
    
    const newContent = content.slice(0, start) + bulletList + content.slice(end);
    updateContent(newContent);
  };

  const insertNumberedList = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.slice(start, end);
    
    const lines = selected.split('\n');
    const numberedList = lines.map((line, i) => line.trim() ? `${i + 1}. ${line.trim()}` : line).join('\n');
    
    const newContent = content.slice(0, start) + numberedList + content.slice(end);
    updateContent(newContent);
  };

  // Custom LinkedIn SVG Icons
  const LinkedInLikeIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24" width="20" height="20">
      <path d="M19.46 11l-3.91-3.91a7 7 0 01-1.69-2.74l-.49-1.47A2.76 2.76 0 0010.76 1 2.75 2.75 0 008 3.74v1.12a9.19 9.19 0 00.46 2.85L8.89 9H4.12A2.12 2.12 0 002 11.12a2.16 2.16 0 00.92 1.76A2.11 2.11 0 002 14.62a2.14 2.14 0 001.28 2 2 2 0 00-.28 1 2.12 2.12 0 002 2.12v.14A2.12 2.12 0 007.12 22h7.49a8.08 8.08 0 003.58-.84l.31-.16H21V11zM19 19h-1l-.73.37a6.14 6.14 0 01-2.69.63H7.72a1 1 0 01-1-.72l-.25-.87-.85-.41A1 1 0 015 17l.17-1-.76-.74A1 1 0 014.27 14l.66-1.09-.73-1.1a.49.49 0 01.08-.7.48.48 0 01.34-.11h7.05l-1.31-3.92A7 7 0 0110 4.86V3.75a.77.77 0 01.75-.75.75.75 0 01.71.51L12 5a9 9 0 002.13 3.5l4.5 4.5H19z"></path>
    </svg>
  );

  const LinkedInCommentIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24" width="20" height="20">
      <path d="M7 9h10v1H7zm0 4h7v-1H7zm16-2a6.78 6.78 0 01-2.84 5.61L12 22v-4H8A7 7 0 018 4h8a7 7 0 017 7zm-2 0a5 5 0 00-5-5H8a5 5 0 000 10h6v2.28L19 15a4.79 4.79 0 002-4z"></path>
    </svg>
  );

  const LinkedInRepostIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24" width="20" height="20">
      <path d="M23 12l-4.61 7H16l4-6H8a3.92 3.92 0 00-4 3.84V17a4 4 0 00.19 1.24L5.12 21H3l-.73-2.22A6.4 6.4 0 012 16.94 6 6 0 018 11h12l-4-6h2.39z"></path>
    </svg>
  );

  const LinkedInSendIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24" width="20" height="20">
      <path d="M21 3L0 10l7.66 4.26L16 8l-6.26 8.34L14 24l7-21z"></path>
    </svg>
  );

  const convertMarkdownToUnicode = (text: string) => {
    let converted = text;
    
    // Convert bold: **text** or __text__ to Unicode bold
    converted = converted.replace(/\*\*(.+?)\*\*/g, (_, content) => {
      return applyUnicodeFormat(content, 'bold');
    });
    converted = converted.replace(/__(.+?)__/g, (_, content) => {
      return applyUnicodeFormat(content, 'bold');
    });
    
    // Convert italic: *text* or _text_ to Unicode italic
    converted = converted.replace(/\*(.+?)\*/g, (_, content) => {
      return applyUnicodeFormat(content, 'italic');
    });
    converted = converted.replace(/_(.+?)_/g, (_, content) => {
      return applyUnicodeFormat(content, 'italic');
    });
    
    // Convert strikethrough: ~~text~~ to Unicode strikethrough
    converted = converted.replace(/~~(.+?)~~/g, (_, content) => {
      return applyUnicodeFormat(content, 'strikethrough');
    });
    
    // Remove headers markdown but keep text (headers don't have Unicode equivalent)
    converted = converted.replace(/^###\s+(.+)$/gm, '$1');
    converted = converted.replace(/^##\s+(.+)$/gm, '$1');
    converted = converted.replace(/^#\s+(.+)$/gm, '$1');
    
    return converted;
  };

  const handleCopy = async () => {
    // Convert markdown to Unicode formatting before copying
    const unicodeText = convertMarkdownToUnicode(content);
    await navigator.clipboard.writeText(unicodeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderMarkdown = (text: string) => {
    // Convert markdown to HTML-like structure for LinkedIn preview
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

  const handleSave = async () => {
    const token = localStorage.getItem('token');
    const topic = searchParams.get('topic') || 'Formatted Post';

    try {
      await fetch('/api/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: topic.slice(0, 100),
          rawContent: content,
          formattedContent: content,
          postType: 'formatted',
          tone: 'custom',
        }),
      });

      router.push('/dashboard');
    } catch {
      alert('Failed to save post');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/dashboard" className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
            HookedIn
          </Link>
          <Link href="/generate" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
            Back to Generate
          </Link>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-12">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold mb-3 text-[#2B2B6F] dark:text-white">
            Format Your LinkedIn Post
          </h2>
          <p className="text-[#74739E] dark:text-[#9493b8]">
            Easily format the text of your LinkedIn post with bold, italic, and more for free.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Editor Section */}
          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg border border-[#74739E]/10">
            <div className="mb-4">
              <h3 className="font-semibold text-[#2B2B6F] dark:text-white mb-3">Editor</h3>
              
              {/* Formatting Toolbar */}
              <div className="flex flex-wrap gap-1 p-2 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg border border-[#74739E]/20 mb-4">
                {/* Font Style Dropdown */}
                <div className="relative font-menu-container">
                  <button
                    onClick={() => setShowFontMenu(!showFontMenu)}
                    className="h-10 px-3 flex items-center justify-center gap-1 border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all"
                    title="Font Style"
                  >
                    <Type size={18} />
                    <span className="text-xs">▼</span>
                  </button>
                  {showFontMenu && (
                    <div className="absolute top-12 left-0 bg-white dark:bg-[#252540] border border-[#74739E]/20 rounded-lg shadow-lg z-10 min-w-[160px] max-h-[300px] overflow-y-auto">
                      <button
                        onClick={() => { applyFormat('bold-italic'); setShowFontMenu(false); }}
                        className="w-full px-4 py-2 text-left text-sm hover:bg-[#F3F4F6] dark:hover:bg-[#1a1a2e] transition-all"
                      >
                        𝘽𝙤𝙡𝙙 𝙄𝙩𝙖𝙡𝙞𝙘
                      </button>
                      <button
                        onClick={() => { applyFormat('monospace'); setShowFontMenu(false); }}
                        className="w-full px-4 py-2 text-left text-sm hover:bg-[#F3F4F6] dark:hover:bg-[#1a1a2e] transition-all"
                      >
                        𝙼𝚘𝚗𝚘𝚜𝚙𝚊𝚌𝚎
                      </button>
                      <button
                        onClick={() => { applyFormat('script'); setShowFontMenu(false); }}
                        className="w-full px-4 py-2 text-left text-sm hover:bg-[#F3F4F6] dark:hover:bg-[#1a1a2e] transition-all"
                      >
                        𝒮𝒸𝓇𝒾𝓅𝓉
                      </button>
                      <button
                        onClick={() => { applyFormat('double-struck'); setShowFontMenu(false); }}
                        className="w-full px-4 py-2 text-left text-sm hover:bg-[#F3F4F6] dark:hover:bg-[#1a1a2e] transition-all"
                      >
                        𝔻𝕠𝕦𝕓𝕝𝕖 𝕊𝕥𝕣𝕦𝕔𝕜
                      </button>
                      <button
                        onClick={() => { applyFormat('fraktur'); setShowFontMenu(false); }}
                        className="w-full px-4 py-2 text-left text-sm hover:bg-[#F3F4F6] dark:hover:bg-[#1a1a2e] transition-all"
                      >
                        𝔉𝔯𝔞𝔨𝔱𝔲𝔯
                      </button>
                      <button
                        onClick={() => { applyFormat('circled'); setShowFontMenu(false); }}
                        className="w-full px-4 py-2 text-left text-sm hover:bg-[#F3F4F6] dark:hover:bg-[#1a1a2e] transition-all"
                      >
                        Ⓒⓘⓡⓒⓛⓔⓓ
                      </button>
                      <button
                        onClick={() => { applyFormat('squared'); setShowFontMenu(false); }}
                        className="w-full px-4 py-2 text-left text-sm hover:bg-[#F3F4F6] dark:hover:bg-[#1a1a2e] transition-all"
                      >
                        🅂🅀🅄🄰🅁🄴🄳
                      </button>
                    </div>
                  )}
                </div>

                <div className="w-px h-10 bg-[#D1D5DB] dark:bg-[#4B5563]"></div>

                {/* Text Formatting */}
                <button
                  onClick={() => applyFormat('bold')}
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all"
                  title="Bold"
                >
                  <Bold size={18} />
                </button>
                <button
                  onClick={() => applyFormat('italic')}
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all"
                  title="Italic"
                >
                  <Italic size={18} />
                </button>
                <button
                  onClick={() => applyFormat('underline')}
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all"
                  title="Underline"
                >
                  <Underline size={18} />
                </button>
                <button
                  onClick={() => applyFormat('strikethrough')}
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all"
                  title="Strikethrough"
                >
                  <Strikethrough size={18} />
                </button>

                <div className="w-px h-10 bg-[#D1D5DB] dark:bg-[#4B5563]"></div>

                {/* Insert Options */}
                <button
                  onClick={insertEmoji}
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all"
                  title="Insert Emoji"
                >
                  <Smile size={18} />
                </button>
                <button
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all opacity-40 cursor-not-allowed"
                  title="Insert Image (Coming Soon)"
                  disabled
                >
                  <Image size={18} />
                </button>
                <button
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all opacity-40 cursor-not-allowed"
                  title="Insert Link (Coming Soon)"
                  disabled
                >
                  <Globe size={18} />
                </button>

                <div className="w-px h-10 bg-[#D1D5DB] dark:bg-[#4B5563]"></div>

                {/* History */}
                <button
                  onClick={undo}
                  disabled={historyIndex <= 0}
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  title="Undo"
                >
                  <Undo size={18} />
                </button>
                <button
                  onClick={redo}
                  disabled={historyIndex >= history.length - 1}
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  title="Redo"
                >
                  <Redo size={18} />
                </button>
                <button
                  onClick={() => applyFormat('normal')}
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all"
                  title="Clear Formatting"
                >
                  <Eraser size={18} />
                </button>

                <div className="w-px h-10 bg-[#D1D5DB] dark:bg-[#4B5563]"></div>

                {/* Lists */}
                <button
                  onClick={insertBulletList}
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all"
                  title="Bullet List"
                >
                  <List size={18} />
                </button>
                <button
                  onClick={insertNumberedList}
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all"
                  title="Numbered List"
                >
                  <ListOrdered size={18} />
                </button>
                <button
                  className="w-10 h-10 flex items-center justify-center border-0 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#252540] text-[#6B7280] dark:text-[#9CA3AF] transition-all opacity-40 cursor-not-allowed"
                  title="Align (Coming Soon)"
                  disabled
                >
                  <AlignLeft size={18} />
                </button>
              </div>

              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => updateContent(e.target.value)}
                placeholder="Write here..."
                className="w-full h-[400px] max-h-[650px] p-4 border border-[#74739E]/20 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] text-base leading-relaxed resize-none"
              />

              <div className="mt-3 text-xs text-[#74739E] dark:text-[#9493b8]">
                {content.length} characters • Select text and click a format button
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleCopy}
                className="flex-1 py-3 border border-[#74739E]/30 rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white transition-all font-medium"
              >
                {copied ? '✓ Copied!' : 'Copy text'}
              </button>
              <button
                onClick={handleSave}
                className="flex-1 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-sm hover:shadow-md font-medium"
              >
                Save Draft
              </button>
            </div>
          </div>

          {/* Preview Section */}
          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg border border-[#74739E]/10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-[#2B2B6F] dark:text-white">Post Preview</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => setIsMobilePreview(false)}
                  className={`p-2 rounded transition-all flex items-center justify-center ${
                    !isMobilePreview
                      ? 'bg-[#2B2B6F] text-white'
                      : 'bg-[#F3F4F6] dark:bg-[#1a1a2e] text-[#6B7280] dark:text-[#9CA3AF]'
                  }`}
                  title="Desktop View"
                >
                  <Monitor size={16} />
                </button>
                <button
                  onClick={() => setIsMobilePreview(true)}
                  className={`p-2 rounded transition-all flex items-center justify-center ${
                    isMobilePreview
                      ? 'bg-[#2B2B6F] text-white'
                      : 'bg-[#F3F4F6] dark:bg-[#1a1a2e] text-[#6B7280] dark:text-[#9CA3AF]'
                  }`}
                  title="Mobile View"
                >
                  <Smartphone size={16} />
                </button>
              </div>
            </div>
            
            <div className={`border border-[#74739E]/20 rounded-lg p-4 bg-[#F8F9FA] dark:bg-[#1a1a2e] max-h-[650px] overflow-auto ${
              isMobilePreview ? 'w-[389px] h-[569px] mx-auto' : ''
            }`}>
              {/* Mock LinkedIn Post */}
              <div className="flex items-start gap-3 mb-4">
                <div className="w-12 h-12 rounded-full overflow-hidden bg-white flex items-center justify-center border border-[#E5E7EB]">
                  <img 
                    src="/assets/logo.svg" 
                    alt="Zeppelin Labs" 
                    className="w-10 h-10 object-contain"
                  />
                </div>
                <div>
                  <div className="font-semibold text-[#2B2B6F] dark:text-white">Zeppelin Labs</div>
                  <div className="text-xs text-[#74739E] dark:text-[#9493b8]">
                    Build in Public | Scale your LinkedIn presence with AI-driven insights
                  </div>
                  <div className="text-xs text-[#74739E] dark:text-[#9493b8]">1h • 🌐</div>
                </div>
              </div>

              <div className="mb-4">
                {content ? (
                  <div className="text-[#2B2B6F] dark:text-white text-sm leading-relaxed">
                    {(() => {
                      const truncateAt = 175;
                      const hasMore = content.length > truncateAt;
                      
                      if (!hasMore) {
                        const rendered = renderMarkdown(content);
                        return (
                          <div 
                            className="whitespace-pre-wrap markdown-content"
                            dangerouslySetInnerHTML={{ __html: rendered }}
                          />
                        );
                      }
                      
                      const beforeMore = content.slice(0, truncateAt);
                      const afterMore = content.slice(truncateAt);
                      const renderedBefore = renderMarkdown(beforeMore);
                      const renderedAfter = renderMarkdown(afterMore);
                      
                      return (
                        <>
                          <div 
                            className="whitespace-pre-wrap markdown-content"
                            dangerouslySetInnerHTML={{ __html: renderedBefore }}
                          />
                          <button className="text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#0A66C2] dark:hover:text-[#0A66C2] font-medium my-1 block">
                            ...more
                          </button>
                          <div 
                            className="whitespace-pre-wrap markdown-content"
                            dangerouslySetInnerHTML={{ __html: renderedAfter }}
                          />
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="text-[#74739E] dark:text-[#9493b8] text-sm italic">
                    Start writing and your post will appear here.
                  </div>
                )}
              </div>

              {content && (
                <>
                  <div className="flex items-center gap-1 text-xs text-[#74739E] dark:text-[#9493b8] mb-3 pb-3 border-b border-[#E5E7EB] dark:border-[#374151]">
                    <div className="flex items-center gap-1">
                      <ThumbsUp size={14} className="text-[#0A66C2]" fill="#0A66C2" />
                      <Heart size={14} className="text-[#DF704D]" fill="#DF704D" />
                      <span className="ml-1">57</span>
                    </div>
                    <span className="ml-auto">24 comments • 6 reposts</span>
                  </div>

                  <div className="flex gap-1 pt-2 border-t border-[#E5E7EB] dark:border-[#374151]">
                    <button className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#374151] rounded transition-all font-medium ${isMobilePreview ? 'flex-col gap-1' : ''}`}>
                      <LinkedInLikeIcon />
                      <span className={isMobilePreview ? 'text-xs' : ''}>Like</span>
                    </button>
                    <button className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#374151] rounded transition-all font-medium ${isMobilePreview ? 'flex-col gap-1' : ''}`}>
                      <LinkedInCommentIcon />
                      <span className={isMobilePreview ? 'text-xs' : ''}>Comment</span>
                    </button>
                    <button className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#374151] rounded transition-all font-medium ${isMobilePreview ? 'flex-col gap-1' : ''}`}>
                      <LinkedInRepostIcon />
                      <span className={isMobilePreview ? 'text-xs' : ''}>Repost</span>
                    </button>
                    <button className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#374151] rounded transition-all font-medium ${isMobilePreview ? 'flex-col gap-1' : ''}`}>
                      <LinkedInSendIcon />
                      <span className={isMobilePreview ? 'text-xs' : ''}>Send</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function FormatPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center">
        <div className="text-[#74739E] dark:text-[#9493b8]">Loading...</div>
      </div>
    }>
      <FormatPageContent />
    </Suspense>
  );
}
