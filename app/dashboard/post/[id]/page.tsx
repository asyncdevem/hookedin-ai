'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { applyUnicodeFormat } from '@/lib/unicode-formatter';
import { 
  ArrowLeft, 
  Copy, 
  Check, 
  Share2, 
  Type, 
  Trash2, 
  Heart, 
  MessageSquare, 
  Repeat, 
  Send,
  AlertCircle
} from 'lucide-react';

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
  const [isPosting, setIsPosting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [userProfile, setUserProfile] = useState<{ name?: string } | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (!token) {
      router.push('/login');
      return;
    }

    if (userStr) {
      try {
        const u = JSON.parse(userStr);
        setUserProfile({ name: u.name || 'Your Profile' });
      } catch (e) {
        console.error(e);
      }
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
    converted = converted.replace(/\*\*(.+?)\*\*/g, (_, c) => applyUnicodeFormat(c, 'bold'));
    converted = converted.replace(/__(.+?)__/g, (_, c) => applyUnicodeFormat(c, 'bold'));
    converted = converted.replace(/\*(.+?)\*/g, (_, c) => applyUnicodeFormat(c, 'italic'));
    converted = converted.replace(/_(.+?)_/g, (_, c) => applyUnicodeFormat(c, 'italic'));
    converted = converted.replace(/~~(.+?)~~/g, (_, c) => applyUnicodeFormat(c, 'strikethrough'));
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
      setError('Failed to delete post');
    } finally {
      setShowDeleteModal(false);
    }
  };

  const handlePostToLinkedIn = async () => {
    if (!post) return;
    setIsPosting(true);
    setError('');
    setSuccess('');
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/linkedin/post', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          content: convertMarkdownToUnicode(post.formattedContent),
          visibility: 'PUBLIC',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to post to LinkedIn. Check connection in Settings.');
      } else {
        setSuccess('🎉 Successfully published to your LinkedIn profile!');
      }
    } catch {
      setError('Network error while publishing');
    } finally {
      setIsPosting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0b0f17]">
        <div className="spinner spinner-lg text-[#0a66c2]" />
      </div>
    );
  }

  if (!post) return null;

  return (
    <>
      <Header />
      <main className="min-h-screen bg-white dark:bg-[#0b0f17] pt-24 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-5">
          {/* Back button */}
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>

          {/* Feedback alerts */}
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>{success}</span>
            </div>
          )}

          {/* Main Card View */}
          <div className="bg-white dark:bg-[#161f30] rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-5">
            {/* Header info */}
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                  {post.title || 'Untitled Post'}
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Saved on {new Date(post.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' })}
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/50 text-[#0a66c2]">
                Draft Post
              </span>
            </div>

            {/* LinkedIn Mock Feed Box */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 bg-white dark:bg-[#111827] space-y-4 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
                  {userProfile?.name?.charAt(0) || 'U'}
                </div>
                <div>
                  <div className="font-bold text-xs text-slate-900 dark:text-white">
                    {userProfile?.name || 'Your Profile'}
                  </div>
                  <div className="text-[11px] text-slate-400">Personal LinkedIn Post • 🌐 Public</div>
                </div>
              </div>

              <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed linkedin-text">
                {post.formattedContent}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-around text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1"><Heart className="w-4 h-4 text-rose-500" /> Like</span>
                <span className="flex items-center gap-1"><MessageSquare className="w-4 h-4 text-blue-500" /> Comment</span>
                <span className="flex items-center gap-1"><Repeat className="w-4 h-4 text-emerald-500" /> Repost</span>
                <span className="flex items-center gap-1"><Send className="w-4 h-4 text-slate-500" /> Send</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied!' : 'Copy Unicode'}</span>
                </button>

                <button
                  onClick={handleFormat}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors"
                >
                  <Type className="w-3.5 h-3.5 text-[#0a66c2]" />
                  <span>Open in Formatter</span>
                </button>

                <button
                  onClick={() => setShowDeleteModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>

              <button
                onClick={handlePostToLinkedIn}
                disabled={isPosting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0a66c2] hover:bg-[#004182] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
              >
                {isPosting ? <div className="spinner spinner-sm text-white" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>Post to LinkedIn Now</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-sm w-full space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Delete Post?</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              This post will be permanently removed from your drafts.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-3.5 py-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </>
  );
}
