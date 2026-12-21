'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import DraftPostModal from '@/components/DraftPostModal';
import ScheduleModal from '@/components/ScheduleModal';
import DeletePostModal from '@/components/DeletePostModal';
import OGAssetModal from '@/components/OGAssetModal';
import LinkedInProfileSwitcher from '@/components/LinkedInProfileSwitcher';
import { Modal, buttonClass, cx } from '@/components/admin/ui';
import {
  Type,
  Trash2,
  Copy,
  Check,
  Send,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Pencil,
  ImagePlus,
  PenSquare,
  ExternalLink,
} from 'lucide-react';

interface Post {
  id: string;
  title?: string;
  formattedContent: string;
  rawContent?: string;
  postType?: string;
  tone?: string;
  hasMedia?: boolean;
  mediaUrl?: string;
  linkedInAccountId?: string | null;
  createdAt: string;
  source?: 'draft' | 'scheduled';
  status?: string;
  scheduledFor?: string;
  linkedinPostId?: string;
  errorMessage?: string;
}

type Tab = 'all' | 'draft' | 'scheduled' | 'published';

const TIER_LABELS: Record<string, string> = {
  free: 'Free',
  byok: 'BYOK',
  starter: 'Starter',
  pro: 'Pro',
  business: 'Business',
};

const isDraft = (p: Post) => p.source !== 'scheduled';
const isPublished = (p: Post) => p.source === 'scheduled' && p.status === 'posted';
const isUpcoming = (p: Post) => p.source === 'scheduled' && p.status !== 'posted';

type ConfirmState =
  | { kind: 'publish'; post: Post }
  | { kind: 'delete-draft'; post: Post }
  | { kind: 'delete-scheduled'; post: Post };

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [subscriptionTier, setSubscriptionTier] = useState('free');
  const [creditsRemaining, setCreditsRemaining] = useState<number>(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  // Posted posts get the dedicated modal (delete from LinkedIn, HookedIn or both)
  const [postedToDelete, setPostedToDelete] = useState<Post | null>(null);

  const [isDraftModalOpen, setIsDraftModalOpen] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [editingScheduledPost, setEditingScheduledPost] = useState<{ id: string; content: string; scheduledFor: Date } | null>(null);
  const [assetPost, setAssetPost] = useState<{ id: string; content: string; type: 'draft' | 'scheduled' } | null>(null);
  const [linkedInAccountId, setLinkedInAccountId] = useState<string | null>(null);

  const showToast = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), tone === 'error' ? 5000 : 3000);
  };

  const fetchUserProfile = async (token: string) => {
    try {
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
      setSubscriptionTier(data.subscriptionTier || 'free');
      setCreditsRemaining(data.creditsRemaining || 0);
    } catch {
      // Cached values from localStorage remain on screen
    }
  };

  const fetchPosts = async (token: string, accountId: string | null) => {
    setLoading(true);
    setLoadError(false);
    try {
      // `all` returns every post; a specific id returns that account's posts plus legacy unassigned ones.
      const url = accountId ? `/api/posts?accountId=${encodeURIComponent(accountId)}` : '/api/posts?accountId=all';
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setPosts(Array.isArray(data) ? data : []);
    } catch {
      setPosts([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const refresh = () => {
    const token = localStorage.getItem('token');
    if (token) fetchPosts(token, linkedInAccountId);
  };

  useEffect(() => {
    const urlToken = searchParams.get('token');
    if (urlToken) {
      // OAuth callback: store the token and clean it out of the URL.
      localStorage.setItem('token', urlToken);
      fetchUserProfile(urlToken);
      router.replace('/dashboard');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setSubscriptionTier(user.subscriptionTier || 'free');
        setCreditsRemaining(user.creditsRemaining ?? 0);
      } catch {
        // Ignore malformed cache
      }
    }
    fetchUserProfile(token);
  }, [router, searchParams]);

  // Load posts on mount and whenever the selected LinkedIn profile changes.
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) fetchPosts(token, linkedInAccountId);
  }, [linkedInAccountId]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast('Could not copy to clipboard', 'error');
    }
  };

  const deleteDraft = async (post: Post) => {
    const token = localStorage.getItem('token');
    setBusyId(post.id);
    try {
      const res = await fetch(`/api/posts/${post.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error();
      setPosts((list) => list.filter((p) => p.id !== post.id));
      showToast('Draft deleted');
    } catch {
      showToast('Could not delete the draft', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const deleteScheduled = async (post: Post) => {
    const token = localStorage.getItem('token');
    setBusyId(post.id);
    try {
      const res = await fetch(`/api/schedule/${post.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not delete the scheduled post');
      }
      setPosts((list) => list.filter((p) => p.id !== post.id));
      showToast('Scheduled post deleted');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not delete the scheduled post', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePostedPost = async (deleteFrom: 'hookedin' | 'linkedin' | 'both') => {
    const post = postedToDelete;
    if (!post) return;
    const token = localStorage.getItem('token');
    setBusyId(post.id);
    try {
      if ((deleteFrom === 'linkedin' || deleteFrom === 'both') && post.linkedinPostId) {
        const res = await fetch('/api/linkedin/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ linkedinPostId: post.linkedinPostId }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok && !data.warning) throw new Error(data.error || 'Could not delete from LinkedIn');
      }
      if (deleteFrom === 'hookedin' || deleteFrom === 'both') {
        const res = await fetch(`/api/schedule/${post.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Could not remove the post from HookedIn');
        }
        setPosts((list) => list.filter((p) => p.id !== post.id));
      }
      showToast(
        deleteFrom === 'both'
          ? 'Deleted from LinkedIn and HookedIn'
          : deleteFrom === 'linkedin'
          ? 'Deleted from LinkedIn'
          : 'Removed from HookedIn'
      );
      setPostedToDelete(null);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not delete the post', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const publishNow = async (post: Post) => {
    setBusyId(post.id);
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('/api/linkedin/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          content: post.formattedContent,
          visibility: 'PUBLIC',
          media: post.hasMedia ? { type: 'image', url: post.mediaUrl || '' } : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not publish. Check your LinkedIn connection in Settings.');
      showToast('Published to LinkedIn');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not publish', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const runConfirm = async () => {
    if (!confirmState) return;
    const { kind, post } = confirmState;
    setConfirmState(null);
    if (kind === 'publish') await publishNow(post);
    if (kind === 'delete-draft') await deleteDraft(post);
    if (kind === 'delete-scheduled') await deleteScheduled(post);
  };

  const counts = {
    all: posts.length,
    draft: posts.filter(isDraft).length,
    scheduled: posts.filter(isUpcoming).length,
    published: posts.filter(isPublished).length,
  };

  const term = searchQuery.trim().toLowerCase();
  const visiblePosts = posts.filter((p) => {
    if (tab === 'draft' && !isDraft(p)) return false;
    if (tab === 'scheduled' && !isUpcoming(p)) return false;
    if (tab === 'published' && !isPublished(p)) return false;
    if (!term) return true;
    return (p.title ?? '').toLowerCase().includes(term) || p.formattedContent.toLowerCase().includes(term);
  });

  const isByok = subscriptionTier === 'byok';
  const tierLabel = TIER_LABELS[subscriptionTier] ?? subscriptionTier;
  const lowCredits = !isByok && creditsRemaining < 10;

  const statusBadge = (p: Post) => {
    if (isDraft(p)) return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">Draft</span>;
    if (p.status === 'posted') return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">Published</span>;
    if (p.status === 'failed') return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300">Failed</span>;
    return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">Scheduled</span>;
  };

  const dateLine = (p: Post) => {
    const fmt = (d: string) => new Date(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    if (p.source === 'scheduled' && p.scheduledFor) {
      return p.status === 'posted' ? `Published ${fmt(p.scheduledFor)}` : `Scheduled for ${fmt(p.scheduledFor)}`;
    }
    return `Created ${new Date(p.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  };

  const iconButton = 'p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors';

  const TABS: Array<{ value: Tab; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'draft', label: 'Drafts' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'published', label: 'Published' },
  ];

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Dashboard</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Your drafts, scheduled posts and what you have published.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setIsDraftModalOpen(true)} className={buttonClass('secondary')}>
                <Plus className="w-4 h-4" aria-hidden />
                Blank draft
              </button>
              <Link href="/generate" className={buttonClass('primary')}>
                <PenSquare className="w-4 h-4" aria-hidden />
                Write with AI
              </Link>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
            <div className="bg-white dark:bg-[#161f30] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-sm text-slate-500 dark:text-slate-400">Credits</div>
              <div className={cx('mt-1 text-2xl font-semibold tabular-nums', lowCredits ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white')}>
                {isByok ? 'Unlimited' : creditsRemaining}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {tierLabel} plan ·{' '}
                {subscriptionTier === 'free' || lowCredits ? (
                  <Link href="/upgrade" className="text-[#0a66c2] font-medium hover:underline">
                    Upgrade
                  </Link>
                ) : (
                  <Link href="/subscription" className="hover:text-slate-900 dark:hover:text-white hover:underline">
                    Manage
                  </Link>
                )}
              </div>
            </div>
            {(
              [
                { label: 'Drafts', value: counts.draft, tab: 'draft' as Tab },
                { label: 'Scheduled', value: counts.scheduled, tab: 'scheduled' as Tab },
                { label: 'Published', value: counts.published, tab: 'published' as Tab },
              ]
            ).map((s) => (
              <button
                key={s.label}
                onClick={() => setTab(s.tab)}
                className={cx(
                  'text-left bg-white dark:bg-[#161f30] border rounded-xl p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2]',
                  tab === s.tab ? 'border-[#0a66c2]' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                )}
              >
                <div className="text-sm text-slate-500 dark:text-slate-400">{s.label}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{loading ? '–' : s.value}</div>
              </button>
            ))}
          </div>

          {/* Posts */}
          <section className="bg-white dark:bg-[#161f30] border border-slate-200 dark:border-slate-800 rounded-xl">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3 p-4 border-b border-slate-200 dark:border-slate-800">
              <div role="tablist" aria-label="Filter posts" className="inline-flex max-w-full overflow-x-auto rounded-lg bg-slate-100 dark:bg-slate-800/70 p-1">
                {TABS.map((t) => (
                  <button
                    key={t.value}
                    role="tab"
                    aria-selected={tab === t.value}
                    onClick={() => setTab(t.value)}
                    className={cx(
                      'inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-sm font-medium whitespace-nowrap transition-colors',
                      tab === t.value
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    )}
                  >
                    {t.label}
                    <span className="text-xs tabular-nums text-slate-400">{counts[t.value]}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-2 lg:ml-auto">
                <LinkedInProfileSwitcher onAccountChange={setLinkedInAccountId} currentAccountId={linkedInAccountId} />
                <div className="relative sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search posts"
                    aria-label="Search posts"
                    className="w-full h-9 pl-9 pr-3 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0a66c2] focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            {loading ? (
              <div className="py-16 flex justify-center" role="status" aria-label="Loading posts">
                <span className="w-5 h-5 border-2 border-[#0a66c2] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : loadError ? (
              <div className="py-14 text-center">
                <p className="text-sm font-medium text-slate-900 dark:text-white">Could not load your posts</p>
                <button onClick={refresh} className="mt-3 text-sm font-medium text-[#0a66c2] hover:underline">
                  Try again
                </button>
              </div>
            ) : visiblePosts.length === 0 ? (
              <div className="py-14 px-6 text-center">
                {posts.length === 0 ? (
                  <>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">No posts yet</p>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Write your first post with AI, or format text you already have for free.
                    </p>
                    <div className="mt-4 flex justify-center gap-2">
                      <Link href="/format" className={buttonClass('secondary')}>Format text</Link>
                      <Link href="/generate" className={buttonClass('primary')}>Write with AI</Link>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {term ? `No posts match “${searchQuery}”.` : 'No posts in this view.'}
                  </p>
                )}
              </div>
            ) : (
              <ul className="grid md:grid-cols-2 gap-px bg-slate-200 dark:bg-slate-800 rounded-b-xl overflow-hidden">
                {visiblePosts.map((post) => {
                  const busy = busyId === post.id;
                  return (
                    <li key={`${post.source}-${post.id}`} className="bg-white dark:bg-[#161f30] p-5 flex flex-col">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          {statusBadge(post)}
                          {post.title && (
                            <h3 className="text-sm font-medium text-slate-900 dark:text-white truncate">{post.title}</h3>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">{dateLine(post)}</span>
                      </div>

                      {post.errorMessage && post.status === 'failed' && (
                        <p className="mt-2 flex items-start gap-1.5 text-xs text-red-700 dark:text-red-400">
                          <AlertCircle className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden />
                          <span className="line-clamp-2">{post.errorMessage}</span>
                        </p>
                      )}

                      <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 line-clamp-4 whitespace-pre-wrap leading-relaxed flex-1">
                        {post.formattedContent}
                      </p>

                      <div className="mt-4 flex items-center justify-between gap-2">
                        <div className="flex items-center -ml-2">
                          <button onClick={() => handleCopy(post.id, post.formattedContent)} className={iconButton} aria-label="Copy text" title="Copy text">
                            {copiedId === post.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                          {!isPublished(post) && (
                            <>
                              <button
                                onClick={() =>
                                  setAssetPost({ id: post.id, content: post.formattedContent, type: post.source === 'scheduled' ? 'scheduled' : 'draft' })
                                }
                                className={iconButton}
                                aria-label="Add image"
                                title="Add image"
                              >
                                <ImagePlus className="w-4 h-4" />
                              </button>
                              <Link
                                href={`/format?content=${encodeURIComponent(post.formattedContent)}&topic=${encodeURIComponent(post.title || '')}`}
                                className={iconButton}
                                aria-label="Open in formatter"
                                title="Open in formatter"
                              >
                                <Type className="w-4 h-4" />
                              </Link>
                            </>
                          )}
                          <button
                            onClick={() =>
                              isPublished(post)
                                ? setPostedToDelete(post)
                                : setConfirmState({ kind: isDraft(post) ? 'delete-draft' : 'delete-scheduled', post })
                            }
                            disabled={busy}
                            className={cx(iconButton, 'hover:!text-red-600')}
                            aria-label="Delete"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          {isDraft(post) && (
                            <>
                              <Link
                                href={`/schedule?content=${encodeURIComponent(post.formattedContent)}&title=${encodeURIComponent(post.title || '')}`}
                                className={buttonClass('secondary', 'sm')}
                              >
                                <Calendar className="w-3.5 h-3.5" aria-hidden />
                                Schedule
                              </Link>
                              <button onClick={() => setConfirmState({ kind: 'publish', post })} disabled={busy} className={buttonClass('primary', 'sm')}>
                                <Send className="w-3.5 h-3.5" aria-hidden />
                                {busy ? 'Publishing…' : 'Publish'}
                              </button>
                            </>
                          )}
                          {isUpcoming(post) && (
                            <button
                              onClick={() => {
                                setEditingScheduledPost({ id: post.id, content: post.formattedContent, scheduledFor: new Date(post.scheduledFor!) });
                                setIsScheduleModalOpen(true);
                              }}
                              className={buttonClass('secondary', 'sm')}
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden />
                              {post.status === 'failed' ? 'Edit and retry' : 'Edit'}
                            </button>
                          )}
                          {isPublished(post) && post.linkedinPostId && (
                            <a
                              href={`https://www.linkedin.com/feed/update/${post.linkedinPostId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={buttonClass('secondary', 'sm')}
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden />
                              View on LinkedIn
                            </a>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          {posts.length >= 20 && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Showing your most recent posts. Older scheduled posts are in the{' '}
              <Link href="/schedule" className="underline">calendar</Link>.
            </p>
          )}
        </div>
      </div>

      {toast && (
        <div
          className="fixed z-[80] bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:w-96 flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161f30] px-4 py-3 text-sm text-slate-900 dark:text-white shadow-lg"
          role={toast.tone === 'error' ? 'alert' : 'status'}
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" aria-hidden />
          ) : (
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {confirmState && (
        <Modal
          title={
            confirmState.kind === 'publish'
              ? 'Publish to LinkedIn now?'
              : confirmState.kind === 'delete-draft'
              ? 'Delete this draft?'
              : 'Delete this scheduled post?'
          }
          description={
            confirmState.kind === 'publish'
              ? 'The post goes live publicly on your main LinkedIn profile straight away.'
              : confirmState.kind === 'delete-draft'
              ? 'This cannot be undone.'
              : 'It will not be published. This cannot be undone.'
          }
          onClose={() => setConfirmState(null)}
          footer={
            <>
              <button onClick={() => setConfirmState(null)} className={buttonClass('secondary')}>
                Cancel
              </button>
              <button onClick={runConfirm} className={buttonClass(confirmState.kind === 'publish' ? 'primary' : 'danger')}>
                {confirmState.kind === 'publish' ? 'Publish now' : 'Delete'}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-4 whitespace-pre-wrap rounded-lg bg-slate-50 dark:bg-slate-900 p-3">
            {confirmState.post.formattedContent}
          </p>
        </Modal>
      )}

      <DraftPostModal
        isOpen={isDraftModalOpen}
        onClose={() => setIsDraftModalOpen(false)}
        linkedInAccountId={linkedInAccountId}
        onRefresh={refresh}
        onSchedule={(content) => {
          setIsDraftModalOpen(false);
          setEditingScheduledPost({ id: '', content, scheduledFor: new Date() });
          setIsScheduleModalOpen(true);
        }}
      />

      <ScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => {
          setIsScheduleModalOpen(false);
          setEditingScheduledPost(null);
        }}
        linkedInAccountId={linkedInAccountId}
        onSuccess={() => {
          refresh();
          setEditingScheduledPost(null);
        }}
        initialDate={editingScheduledPost?.scheduledFor}
        initialContent={editingScheduledPost?.content}
        editingPostId={editingScheduledPost?.id || undefined}
      />

      {postedToDelete && (
        <DeletePostModal
          isOpen
          onClose={() => setPostedToDelete(null)}
          onDelete={handleDeletePostedPost}
          postContent={postedToDelete.formattedContent}
          linkedinPostId={postedToDelete.linkedinPostId}
        />
      )}

      {assetPost && (
        <OGAssetModal
          isOpen
          onClose={() => setAssetPost(null)}
          postId={assetPost.id}
          postContent={assetPost.content}
          postType={assetPost.type}
          onAssetAttached={refresh}
        />
      )}
    </DashboardLayout>
  );
}

export default function Dashboard() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <span className="w-5 h-5 border-2 border-[#0a66c2] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
