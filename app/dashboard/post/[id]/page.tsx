'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { applyUnicodeFormat } from '@/lib/unicode-formatter';
import { ThumbsUp, Heart } from 'lucide-react';
import SchedulePostModal from '@/components/SchedulePostModal';

interface Post {
  id: string;
  title?: string;
  formattedContent: string;
  createdAt: string;
}

export default function PostDetailPage() {
  const router = useRouter();
  const params = useParams();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [isPaidUser, setIsPaidUser] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      setIsPaidUser(user.isPaid || user.subscriptionTier !== 'free');
    }

    fetchPost(token);
  }, [router, params.id]);

  const fetchPost = async (token: string) => {
    try {
      const res = await fetch(`/api/posts/${params.id}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      if (!res.ok) {
        router.push('/dashboard');
        return;
      }

      const data = await res.json();
      setPost(data);
    } catch {
      router.push('/dashboard');
    } finally {
      setLoading(false);
    }
  };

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
    
    // Remove headers markdown but keep text
    converted = converted.replace(/^###\s+(.+)$/gm, '$1');
    converted = converted.replace(/^##\s+(.+)$/gm, '$1');
    converted = converted.replace(/^#\s+(.+)$/gm, '$1');
    
    return converted;
  };

  const handleCopy = async () => {
    if (!post) return;
    const unicodeText = convertMarkdownToUnicode(post.formattedContent);
    await navigator.clipboard.writeText(unicodeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFormat = () => {
    if (!post) return;
    localStorage.setItem('formatContent', post.formattedContent);
    router.push('/format');
  };

  const handleDelete = async () => {
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`/api/posts/${params.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        router.push('/dashboard');
      }
    } catch {
      alert('Failed to delete post');
    } finally {
      setShowDeleteModal(false);
    }
  };

  const handleSchedule = async (scheduledFor: Date, _postAsPage?: boolean, _organizationId?: string, _organizationName?: string, media?: any) => {
    if (!post) return;
    
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('/api/schedule/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          postContent: post.formattedContent,
          scheduledFor: scheduledFor.toISOString(),
          media: media || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to schedule post');
      }

      // Redirect to schedule calendar
      router.push('/schedule');
    } catch (error: any) {
      alert(error.message || 'Failed to schedule post');
    }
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

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center">
        <div className="text-[#74739E] dark:text-[#9493b8]">Loading...</div>
      </div>
    );
  }

  if (!post) {
    return null;
  }

  const unicodeContent = convertMarkdownToUnicode(post.formattedContent);

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/dashboard" className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
            HookedIn
          </Link>
          <Link href="/dashboard" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
            Back to Dashboard
          </Link>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 py-12">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold mb-3 text-[#2B2B6F] dark:text-white">
            Your LinkedIn Post
          </h2>
          <p className="text-[#74739E] dark:text-[#9493b8]">
            Preview and copy your formatted post
          </p>
        </div>

        <div className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg border border-[#74739E]/10 mb-6">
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
              <div className="text-xs text-[#74739E] dark:text-[#9493b8]">
                {new Date(post.createdAt).toLocaleDateString()} • 🌐
              </div>
            </div>
          </div>

          <div className="mb-4">
            <div className="text-[#2B2B6F] dark:text-white text-sm leading-relaxed whitespace-pre-wrap">
              {unicodeContent}
            </div>
          </div>

          <div className="flex items-center gap-1 text-xs text-[#74739E] dark:text-[#9493b8] mb-3 pb-3 border-b border-[#E5E7EB] dark:border-[#374151]">
            <div className="flex items-center gap-1">
              <ThumbsUp size={14} className="text-[#0A66C2]" fill="#0A66C2" />
              <Heart size={14} className="text-[#DF704D]" fill="#DF704D" />
              <span className="ml-1">57</span>
            </div>
            <span className="ml-auto">24 comments • 6 reposts</span>
          </div>

          <div className="flex gap-1 pt-2 border-t border-[#E5E7EB] dark:border-[#374151]">
            <button className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#374151] rounded transition-all font-medium">
              <LinkedInLikeIcon />
              <span>Like</span>
            </button>
            <button className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#374151] rounded transition-all font-medium">
              <LinkedInCommentIcon />
              <span>Comment</span>
            </button>
            <button className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#374151] rounded transition-all font-medium">
              <LinkedInRepostIcon />
              <span>Repost</span>
            </button>
            <button className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#374151] rounded transition-all font-medium">
              <LinkedInSendIcon />
              <span>Send</span>
            </button>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleFormat}
            className="flex-1 py-3 bg-[#2B2B6F] text-white rounded-lg hover:bg-[#1f1f52] transition-all shadow-sm hover:shadow-md font-medium"
          >
            Format Post
          </button>
          {isPaidUser && (
            <button
              onClick={() => setShowScheduleModal(true)}
              className="flex-1 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-sm hover:shadow-md font-medium"
            >
              Schedule Post
            </button>
          )}
          <button
            onClick={handleCopy}
            className="flex-1 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-sm hover:shadow-md font-medium"
          >
            {copied ? '✓ Copied!' : 'Copy to LinkedIn'}
          </button>
          <button
            onClick={handleDelete}
            className="px-6 py-3 border border-red-500 text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-all font-medium"
          >
            Delete
          </button>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#252540] rounded-xl shadow-2xl max-w-md w-full p-6 border border-[#74739E]/20">
            <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-3">
              HookedIn says
            </h3>
            <p className="text-[#74739E] dark:text-[#9493b8] mb-6">
              Are you sure you want to delete this post?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-6 py-2.5 rounded-lg bg-[#E5E7EB] dark:bg-[#374151] text-[#2B2B6F] dark:text-white hover:bg-[#D1D5DB] dark:hover:bg-[#4B5563] transition-all font-medium"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-6 py-2.5 rounded-lg bg-[#0A66C2] text-white hover:bg-[#004182] transition-all font-medium"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Modal */}
      {post && (
        <SchedulePostModal
          isOpen={showScheduleModal}
          onClose={() => setShowScheduleModal(false)}
          postContent={post.formattedContent}
          onSchedule={handleSchedule}
        />
      )}
    </div>
  );
}
