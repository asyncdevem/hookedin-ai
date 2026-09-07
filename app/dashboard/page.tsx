'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import DraftPostModal from '@/components/DraftPostModal';
import ScheduleModal from '@/components/ScheduleModal';
import DeletePostModal from '@/components/DeletePostModal';
import OGAssetModal from '@/components/OGAssetModal';
import { 
  Sparkles, 
  Type, 
  Zap, 
  Trash2, 
  Copy, 
  Check, 
  Share2, 
  Plus, 
  Layers, 
  ShieldCheck, 
  Search,
  CheckCircle2,
  Calendar,
  Edit3,
  ImagePlus
} from 'lucide-react';

import LinkedInProfileSwitcher from '@/components/LinkedInProfileSwitcher';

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

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [postToDelete, setPostToDelete] = useState<string | null>(null);
  const [isPaidUser, setIsPaidUser] = useState(false);
  const [subscriptionTier, setSubscriptionTier] = useState('free');
  const [creditsRemaining, setCreditsRemaining] = useState<number>(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingScheduledId, setDeletingScheduledId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'all' | 'draft' | 'scheduled' | 'posted'>('all');
  
  // Delete modal state for scheduled posts
  const [showScheduledDeleteModal, setShowScheduledDeleteModal] = useState(false);
  const [postToDeleteScheduled, setPostToDeleteScheduled] = useState<Post | null>(null);
  
  // Draft modal
  const [isDraftModalOpen, setIsDraftModalOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState<{ title?: string; content?: string } | null>(null);

  // Schedule modal for editing scheduled posts
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [editingScheduledPost, setEditingScheduledPost] = useState<{ id: string; content: string; scheduledFor: Date } | null>(null);

  // OG Asset modal
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [assetPost, setAssetPost] = useState<{ id: string; content: string; type: 'draft' | 'scheduled' } | null>(null);

  const [linkedInAccountId, setLinkedInAccountId] = useState<string | null>(null);
  const [linkedInAccount, setLinkedInAccount] = useState<{
    connected: boolean;
    name?: string;
    email?: string;
    avatar?: string;
  } | null>(null);

  const fetchUserProfile = async (token?: string) => {
    const authToken = token || localStorage.getItem('token');
    if (!authToken) return;

    try {
      const res = await fetch('/api/user/profile', {
        headers: { 'Authorization': `Bearer ${authToken}` },
      });

      if (res.ok) {
        const data = await res.json();
        // Store in localStorage
        localStorage.setItem('user', JSON.stringify({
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
        }));

        // Update state
        setIsPaidUser(data.isPaid);
        setSubscriptionTier(data.subscriptionTier || 'free');
        setCreditsRemaining(data.creditsRemaining || 0);
        setLinkedInAccount({
          connected: data.hasLinkedInAuth,
          name: data.name,
          email: data.email,
          avatar: data.avatar,
        });
      }
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
    }
  };

  useEffect(() => {
    const urlToken = searchParams.get('token');
    
    if (urlToken) {
      // OAuth callback - only token is provided
      localStorage.setItem('token', urlToken);
      // Fetch user profile and posts
      fetchUserProfile(urlToken);
      fetchPosts(urlToken);
      // Clean URL to remove token parameter
      router.replace('/dashboard');
      return;
    }

    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (!token) {
      router.push('/login');
      return;
    }

    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setIsPaidUser(user.isPaid || user.subscriptionTier !== 'free');
        setSubscriptionTier(user.subscriptionTier || 'free');
        setCreditsRemaining(user.creditsRemaining ?? 0);
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    }

    fetchPosts(token);
    fetchLinkedInAccount(token);
  }, [router, searchParams]);

  // Refetch posts when LinkedIn account changes
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      console.log('[Dashboard useEffect] LinkedInAccountId changed to:', linkedInAccountId);
      fetchPosts(token);
    }
  }, [linkedInAccountId]); // Re-fetch whenever account changes

  const fetchPosts = async (token: string) => {
    setLoading(true); // Show loading state when fetching
    try {
      // Build URL based on selected account:
      // - null (All Profiles): accountId=all → shows only NULL linkedin_account_id posts
      // - specific ID: accountId={id} → shows only that account's posts
      // - undefined/not set: no param → shows all posts (this shouldn't happen anymore)
      const url = linkedInAccountId 
        ? `/api/posts?accountId=${linkedInAccountId}`
        : '/api/posts?accountId=all'; // null means "All Profiles" → legacy NULL posts
        
      console.log('[Dashboard] Fetching posts with accountId:', linkedInAccountId || 'all (NULL posts)');
        
      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      console.log('[Dashboard] Received posts:', data.length, 'posts');
      setPosts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch posts:', error);
      setPosts([]); // Clear posts on error
    } finally {
      setLoading(false);
    }
  };

  const fetchLinkedInAccount = async (token: string) => {
    try {
      const res = await fetch('/api/user/profile', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setLinkedInAccount({
          connected: !!data.hasLinkedInAuth || !!data.linkedinId,
          name: data.name,
          email: data.email,
          avatar: data.avatar,
        });
        if (typeof data.creditsRemaining === 'number') {
          setCreditsRemaining(data.creditsRemaining);
        }
      }
    } catch {
      console.error('Failed to fetch LinkedIn account info');
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('Copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = (postId: string) => {
    setPostToDelete(postId);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!postToDelete) return;
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`/api/posts/${postToDelete}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        setPosts(posts.filter((p) => p.id !== postToDelete));
        showToast('Post deleted successfully');
      }
    } catch {
      showToast('Failed to delete post');
    } finally {
      setShowDeleteModal(false);
      setPostToDelete(null);
    }
  };

  const handleDeleteScheduledPost = async (post: Post) => {
    // If post is posted, show the delete modal with options
    if (post.status === 'posted') {
      setPostToDeleteScheduled(post);
      setShowScheduledDeleteModal(true);
      return;
    }

    // For pending/failed posts, use simple confirmation
    const confirmMessage = 'Are you sure you want to delete this scheduled post?';
    
    if (!confirm(confirmMessage)) {
      return;
    }

    setDeletingScheduledId(post.id);
    const token = localStorage.getItem('token');
    
    try {
      const res = await fetch(`/api/schedule/${post.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        setPosts(posts.filter((p) => p.id !== post.id));
        showToast('Scheduled post deleted successfully');
      } else {
        const data = await res.json();
        showToast(data.error || 'Failed to delete scheduled post');
      }
    } catch {
      showToast('Failed to delete scheduled post');
    } finally {
      setDeletingScheduledId(null);
    }
  };

  const handleDeletePostedPost = async (deleteFrom: 'hookedin' | 'linkedin' | 'both') => {
    if (!postToDeleteScheduled) return;

    const token = localStorage.getItem('token');
    setDeletingScheduledId(postToDeleteScheduled.id);

    try {
      // Delete from LinkedIn
      if (deleteFrom === 'linkedin' || deleteFrom === 'both') {
        if (postToDeleteScheduled.linkedinPostId) {
          const linkedinRes = await fetch('/api/linkedin/delete', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`,
            },
            body: JSON.stringify({
              linkedinPostId: postToDeleteScheduled.linkedinPostId,
            }),
          });

          const linkedinData = await linkedinRes.json();
          
          if (!linkedinRes.ok && !linkedinData.warning) {
            showToast(linkedinData.error || 'Failed to delete from LinkedIn');
            setDeletingScheduledId(null);
            return;
          }

          if (linkedinData.warning) {
            showToast('⚠️ Post already deleted from LinkedIn');
          }
        }
      }

      // Delete from HookedIn database
      if (deleteFrom === 'hookedin' || deleteFrom === 'both') {
        const res = await fetch(`/api/schedule/${postToDeleteScheduled.id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` },
        });

        if (res.ok) {
          setPosts(posts.filter((p) => p.id !== postToDeleteScheduled.id));
        } else {
          const data = await res.json();
          showToast(data.error || 'Failed to delete from HookedIn');
          setDeletingScheduledId(null);
          return;
        }
      }

      // Success message
      if (deleteFrom === 'both') {
        showToast('✅ Post deleted from both LinkedIn and HookedIn');
      } else if (deleteFrom === 'linkedin') {
        showToast('✅ Post deleted from LinkedIn');
      } else {
        showToast('✅ Record removed from HookedIn');
      }

      setShowScheduledDeleteModal(false);
      setPostToDeleteScheduled(null);
    } catch (error) {
      console.error('Delete error:', error);
      showToast('Failed to delete post');
    } finally {
      setDeletingScheduledId(null);
    }
  };

  const handlePostToLinkedIn = async (post: Post) => {
    setPublishingId(post.id);
    const token = localStorage.getItem('token');
    try {
      // Check if post has attached media (OG asset or other media)
      let mediaPayload = null;
      if (post.hasMedia) {
        mediaPayload = {
          type: 'image',
          url: post.mediaUrl || '',
        };
      }

      const res = await fetch('/api/linkedin/post', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          content: post.formattedContent,
          visibility: 'PUBLIC',
          media: mediaPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to post to LinkedIn. Check connection in Settings.');
      } else {
        showToast('🎉 Successfully posted to your personal LinkedIn profile!');
      }
    } catch {
      showToast('Network error while publishing');
    } finally {
      setPublishingId(null);
    }
  };

  const filteredPosts = posts.filter((p) => {
    const term = searchQuery.toLowerCase();
    const matchesSearch = (
      (p.title && p.title.toLowerCase().includes(term)) ||
      p.formattedContent.toLowerCase().includes(term)
    );
    
    // Apply tab filter
    if (filterTab === 'draft') {
      return matchesSearch && p.source === 'draft';
    } else if (filterTab === 'scheduled') {
      return matchesSearch && p.source === 'scheduled' && p.status === 'pending';
    } else if (filterTab === 'posted') {
      return matchesSearch && p.source === 'scheduled' && p.status === 'posted';
    }
    
    // 'all' tab - show everything
    return matchesSearch;
  });

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-6">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Toast Message */}
          {toastMessage && (
            <div className="fixed bottom-6 right-6 z-50 p-4 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl border border-slate-700 flex items-center gap-2 animate-in slide-in-from-bottom-2 duration-150">
              <CheckCircle2 className="w-4 h-4 text-[#0a66c2]" />
              <span>{toastMessage}</span>
            </div>
          )}

          {/* Top Header */}
          <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Creator Dashboard
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage your saved posts, check generation credits, and publish to LinkedIn.
            </p>
          </div>

          {/* Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Credits */}
            <div className="bg-white dark:bg-[#161f30] p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Available Credits</p>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{creditsRemaining}</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">1 credit / standard post</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-500 flex items-center justify-center">
                <Zap className="w-5 h-5 fill-amber-500" />
              </div>
            </div>

            {/* Plan Tier */}
            <div className="bg-white dark:bg-[#161f30] p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Current Plan</p>
                <h3 className="text-2xl font-extrabold capitalize text-slate-900 dark:text-white mt-1">
                  {subscriptionTier}
                </h3>
                {!isPaidUser ? (
                  <Link href="/upgrade" className="text-[11px] text-[#0a66c2] font-bold hover:underline">
                    Upgrade to Pro →
                  </Link>
                ) : (
                  <span className="text-[11px] text-emerald-600 font-semibold">Active Plan</span>
                )}
              </div>
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0a66c2] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>

            {/* LinkedIn Connection */}
            {/* LinkedIn Profile Switcher */}
            <LinkedInProfileSwitcher 
              onAccountChange={(accountId) => setLinkedInAccountId(accountId)}
              currentAccountId={linkedInAccountId}
            />

            {/* Saved Drafts */}
            <div className="bg-white dark:bg-[#161f30] p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Saved Drafts</p>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{posts.length}</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">Posts in archive</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center">
                <Layers className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Drafts Archive */}
          <div className="bg-white dark:bg-[#161f30] rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-5">
            {/* Filter Tabs */}
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 overflow-x-auto scrollbar-hide">
              <button
                onClick={() => setFilterTab('all')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-sm whitespace-nowrap flex-shrink-0 ${
                  filterTab === 'all'
                    ? 'bg-[#0a66c2] text-white shadow-md'
                    : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700'
                }`}
              >
                All ({posts.length})
              </button>
              <button
                onClick={() => setFilterTab('draft')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-sm whitespace-nowrap flex-shrink-0 ${
                  filterTab === 'draft'
                    ? 'bg-purple-600 text-white shadow-md'
                    : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700'
                }`}
              >
                Draft ({posts.filter(p => p.source === 'draft').length})
              </button>
              <button
                onClick={() => setFilterTab('scheduled')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-sm whitespace-nowrap flex-shrink-0 ${
                  filterTab === 'scheduled'
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700'
                }`}
              >
                Scheduled ({posts.filter(p => p.source === 'scheduled' && p.status === 'pending').length})
              </button>
              <button
                onClick={() => setFilterTab('posted')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-sm whitespace-nowrap flex-shrink-0 ${
                  filterTab === 'posted'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700'
                }`}
              >
                Posted ({posts.filter(p => p.source === 'scheduled' && p.status === 'posted').length})
              </button>
            </div>
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-base text-slate-900 dark:text-white">Post Archive</h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {filteredPosts.length}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-60">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search posts..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
                  />
                </div>

                <button
                  onClick={() => {
                    setEditingDraft(null);
                    setIsDraftModalOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a66c2] hover:bg-[#004182] text-white text-xs font-bold shadow-xs transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Draft</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="py-16 text-center">
                <div className="spinner spinner-lg text-[#0a66c2] mx-auto" />
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="py-16 text-center text-slate-400 space-y-2">
                <Layers className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">No posts found</p>
                <p className="text-[11px] max-w-sm mx-auto text-slate-400">
                  {searchQuery ? 'No posts matched your search query.' : 'You haven’t created any posts yet.'}
                </p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {filteredPosts.map((post) => (
                  <div
                    key={post.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-[#0a66c2]/50 transition-colors flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <h3 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                            {post.title || (post.source === 'scheduled' ? 'Scheduled Post' : 'Untitled Post')}
                          </h3>
                          {post.source === 'scheduled' && post.status && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex-shrink-0 ${
                                post.status === 'posted'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600'
                                  : post.status === 'failed'
                                  ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-600'
                                  : 'bg-amber-50 dark:bg-amber-950/30 text-amber-600'
                              }`}
                            >
                              {post.status === 'posted' ? '✓ Posted' : post.status === 'failed' ? '✗ Failed' : 'Pending'}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 flex-shrink-0">
                          {new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                      {post.source === 'scheduled' && post.scheduledFor && (
                        <p className="text-[10px] text-slate-400 mb-1">
                          Scheduled: {new Date(post.scheduledFor).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      )}
                      {post.errorMessage && (
                        <p className="text-[10px] text-rose-600 dark:text-rose-400 mb-1 line-clamp-1">
                          Error: {post.errorMessage}
                        </p>
                      )}
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 whitespace-pre-wrap leading-relaxed">
                        {post.formattedContent}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-1 justify-start">
                        <button
                          onClick={() => handleCopy(post.id, post.formattedContent)}
                          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 text-xs transition-colors"
                          title="Copy Content"
                        >
                          {copiedId === post.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => {
                            setAssetPost({
                              id: post.id,
                              content: post.formattedContent,
                              type: post.source === 'scheduled' ? 'scheduled' : 'draft',
                            });
                            setIsAssetModalOpen(true);
                          }}
                          className="p-1.5 rounded-md hover:bg-gradient-to-br hover:from-purple-50 hover:to-pink-50 dark:hover:from-purple-950/30 dark:hover:to-pink-950/30 text-slate-500 hover:text-purple-600 text-xs transition-colors"
                          title="Generate Visual Asset"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                        </button>
                        <Link
                          href={`/format?content=${encodeURIComponent(post.formattedContent)}&topic=${encodeURIComponent(post.title || '')}`}
                          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 text-xs transition-colors"
                          title="Open in Formatter"
                        >
                          <Type className="w-3.5 h-3.5 text-[#0a66c2]" />
                        </Link>
                        {post.source !== 'scheduled' && (
                          <button
                            onClick={() => handleDelete(post.id)}
                            className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-400 hover:text-rose-600 text-xs transition-colors"
                            title="Delete Draft"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap justify-end">
                        {post.source !== 'scheduled' && (
                          <>
                            <button
                              onClick={() => handlePostToLinkedIn(post)}
                              disabled={publishingId === post.id}
                              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0a66c2] hover:bg-[#004182] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
                            >
                              {publishingId === post.id ? (
                                <div className="spinner spinner-sm text-white" />
                              ) : (
                                <Share2 className="w-3 h-3" />
                              )}
                              <span>Post Now</span>
                            </button>

                            <Link
                              href={`/schedule?content=${encodeURIComponent(post.formattedContent)}&title=${encodeURIComponent(post.title || '')}`}
                              className="flex items-center gap-1.5 px-3 py-1 rounded-lg border border-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/30 text-purple-600 text-xs font-bold transition-colors"
                            >
                              <Calendar className="w-3 h-3" />
                              <span>Schedule</span>
                            </Link>
                          </>
                        )}
                        {post.source === 'scheduled' && (post.status === 'pending' || post.status === 'failed') && (
                          <>
                            <button
                              onClick={() => {
                                setEditingScheduledPost({
                                  id: post.id,
                                  content: post.formattedContent,
                                  scheduledFor: new Date(post.scheduledFor!),
                                });
                                setIsScheduleModalOpen(true);
                              }}
                              className="flex items-center gap-1.5 px-3 py-1 rounded-lg border border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-blue-600 text-xs font-bold transition-colors"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => handleDeleteScheduledPost(post)}
                              disabled={deletingScheduledId === post.id}
                              className="flex items-center gap-1.5 px-3 py-1 rounded-lg border border-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 text-xs font-bold transition-colors disabled:opacity-50"
                            >
                              {deletingScheduledId === post.id ? (
                                <div className="w-3 h-3 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Trash2 className="w-3 h-3" />
                              )}
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                        {post.source === 'scheduled' && post.status === 'posted' && (
                          <>
                            {post.linkedinPostId && (
                              <a
                                href={`https://www.linkedin.com/feed/update/${post.linkedinPostId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0a66c2] hover:bg-[#004182] text-white text-xs font-bold shadow-xs transition-colors"
                              >
                                <Share2 className="w-3 h-3" />
                                <span>View on LinkedIn</span>
                              </a>
                            )}
                            <button
                              onClick={() => handleDeleteScheduledPost(post)}
                              disabled={deletingScheduledId === post.id}
                              className="flex items-center gap-1.5 px-3 py-1 rounded-lg border border-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 text-xs font-bold transition-colors disabled:opacity-50"
                              title="Delete options"
                            >
                              {deletingScheduledId === post.id ? (
                                <div className="w-3 h-3 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Trash2 className="w-3 h-3" />
                              )}
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-sm w-full space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Delete Draft?</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Are you sure you want to delete this post draft? This action cannot be undone.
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

      {/* Draft Modal */}
      <DraftPostModal
        isOpen={isDraftModalOpen}
        onClose={() => setIsDraftModalOpen(false)}
        linkedInAccountId={linkedInAccountId}
        initialTitle={editingDraft?.title}
        initialContent={editingDraft?.content}
        onRefresh={() => {
          const token = localStorage.getItem('token');
          if (token) fetchPosts(token);
        }}
        onSchedule={(content, media) => {
          // Close draft modal and open schedule modal with the content
          setIsDraftModalOpen(false);
          setEditingScheduledPost({
            id: '', // Will be used as undefined for ScheduleModal
            content: content,
            scheduledFor: new Date(),
          });
          setIsScheduleModalOpen(true);
        }}
      />

      {/* Schedule Modal for editing scheduled posts */}
      <ScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => {
          setIsScheduleModalOpen(false);
          setEditingScheduledPost(null);
        }}
        linkedInAccountId={linkedInAccountId}
        onSuccess={() => {
          const token = localStorage.getItem('token');
          if (token) fetchPosts(token);
          setEditingScheduledPost(null);
        }}
        initialDate={editingScheduledPost?.scheduledFor}
        initialContent={editingScheduledPost?.content}
        editingPostId={editingScheduledPost?.id || undefined}
      />

      {/* Delete Post Modal */}
      {showScheduledDeleteModal && postToDeleteScheduled && (
        <DeletePostModal
          isOpen={showScheduledDeleteModal}
          onClose={() => {
            setShowScheduledDeleteModal(false);
            setPostToDeleteScheduled(null);
          }}
          onDelete={handleDeletePostedPost}
          postContent={postToDeleteScheduled.formattedContent}
          linkedinPostId={postToDeleteScheduled.linkedinPostId}
        />
      )}

      {/* OG Asset Modal */}
      {isAssetModalOpen && assetPost && (
        <OGAssetModal
          isOpen={isAssetModalOpen}
          onClose={() => {
            setIsAssetModalOpen(false);
            setAssetPost(null);
          }}
          postId={assetPost.id}
          postContent={assetPost.content}
          postType={assetPost.type}
          onAssetAttached={() => {
            const token = localStorage.getItem('token');
            if (token) {
              fetchPosts(token);
            }
          }}
        />
      )}

    </DashboardLayout>
  );
}

export default function Dashboard() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="spinner spinner-lg text-[#0a66c2]" />
      </div>
    }>
      <DashboardContent />
    </Suspense>
  );
}
