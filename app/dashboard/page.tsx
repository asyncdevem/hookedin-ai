'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import ScheduledPostsList from '@/components/ScheduledPostsList';
import SchedulePostModal from '@/components/SchedulePostModal';

interface Post {
  id: string;
  title?: string;
  formattedContent: string;
  createdAt: string;
}

interface ScheduledPost {
  id: string;
  postContent: string;
  scheduledFor: string;
  status: 'pending' | 'posted' | 'failed';
  linkedinPostId?: string;
  errorMessage?: string;
  createdAt: string;
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [posts, setPosts] = useState<Post[]>([]);
  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [postToDelete, setPostToDelete] = useState<string | null>(null);
  const [isPaidUser, setIsPaidUser] = useState(false);
  const [subscriptionTier, setSubscriptionTier] = useState('free');
  const [activeTab, setActiveTab] = useState<'drafts' | 'scheduled'>('drafts');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingScheduledPost, setEditingScheduledPost] = useState<ScheduledPost | null>(null);
  const [linkedInAccount, setLinkedInAccount] = useState<{
    connected: boolean;
    name?: string;
    email?: string;
    avatar?: string;
  } | null>(null);

  useEffect(() => {
    // First check if we have token in URL (OAuth callback)
    const urlToken = searchParams.get('token');
    const urlUser = searchParams.get('user');
    
    if (urlToken && urlUser) {
      // Store OAuth tokens and reload
      console.log('[Dashboard] OAuth callback detected, storing tokens...');
      localStorage.setItem('token', urlToken);
      localStorage.setItem('user', urlUser);
      // Redirect to clean URL
      router.replace('/dashboard');
      return;
    }

    // Then check localStorage
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (!token) {
      router.push('/login');
      return;
    }

    if (userStr) {
      const user = JSON.parse(userStr);
      setIsAdmin(user.role === 'admin');
      setIsPaidUser(user.isPaid || user.subscriptionTier !== 'free');
      setSubscriptionTier(user.subscriptionTier || 'free');
    }

    // Check if we should show scheduled tab from URL
    const tab = searchParams?.get('tab');
    if (tab === 'scheduled') {
      setActiveTab('scheduled');
    }

    fetchPosts(token);
    fetchLinkedInAccount(token);
    if (isPaidUser) {
      fetchScheduledPosts(token);
    }
  }, [router, searchParams, isPaidUser]);

  const fetchPosts = async (token: string) => {
    try {
      const res = await fetch('/api/posts', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      setPosts(data);
    } catch {
      console.error('Failed to fetch posts');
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
          connected: data.hasLinkedInAuth,
          name: data.name,
          email: data.email,
          avatar: data.avatar,
        });
      }
    } catch {
      console.error('Failed to fetch LinkedIn account info');
    }
  };

  const fetchScheduledPosts = async (token: string) => {
    try {
      const res = await fetch('/api/schedule', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      setScheduledPosts(data);
    } catch {
      console.error('Failed to fetch scheduled posts');
    }
  };

  const handleDelete = async (postId: string) => {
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
        setPosts(posts.filter(p => p.id !== postToDelete));
      }
    } catch {
      alert('Failed to delete post');
    } finally {
      setShowDeleteModal(false);
      setPostToDelete(null);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/');
  };

  const handleDeleteScheduledPost = async (id: string) => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`/api/schedule/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        setScheduledPosts(scheduledPosts.filter(p => p.id !== id));
      }
    } catch {
      alert('Failed to delete scheduled post');
    }
  };

  const handleEditScheduledPost = (post: ScheduledPost) => {
    setEditingScheduledPost(post);
    setShowScheduleModal(true);
  };

  const handleUpdateScheduledPost = async (scheduledFor: Date) => {
    if (!editingScheduledPost) return;

    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`/api/schedule/${editingScheduledPost.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          scheduledFor: scheduledFor.toISOString(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setScheduledPosts(scheduledPosts.map(p => 
          p.id === editingScheduledPost.id ? data.scheduledPost : p
        ));
        setShowScheduleModal(false);
        setEditingScheduledPost(null);
      } else {
        throw new Error('Failed to update');
      }
    } catch (error) {
      throw error;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-[#2B2B6F] dark:text-white">HookedIn</h1>
          <div className="flex gap-4 items-center">
            {/* LinkedIn Account Badge */}
            {linkedInAccount?.connected ? (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-[#0077b5]/10 rounded-full">
                <svg className="w-4 h-4 text-[#0077b5]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
                <span className="text-sm text-[#0077b5] font-medium">
                  {linkedInAccount.name || 'LinkedIn Connected'}
                </span>
              </div>
            ) : (
              <Link 
                href="/connect-linkedin"
                className="flex items-center gap-2 px-3 py-1.5 bg-amber-100 dark:bg-amber-900/20 rounded-full hover:bg-amber-200 dark:hover:bg-amber-900/30 transition-colors"
              >
                <svg className="w-4 h-4 text-amber-600 dark:text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span className="text-sm text-amber-700 dark:text-amber-400 font-medium">
                  Connect LinkedIn
                </span>
              </Link>
            )}
            {isAdmin && (
              <Link href="/admin" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
                Admin
              </Link>
            )}
            <Link href="/settings" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
              Settings
            </Link>
            <button onClick={handleLogout} className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
              Logout
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {/* Subscription Status Banner */}
        {!isPaidUser && (
          <div className="mb-8 bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] rounded-xl p-6 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold mb-2">🚀 Upgrade to Pro</h3>
                <p className="text-white/90 mb-3">
                  Unlock AI-powered post generation and save unlimited drafts
                </p>
                <div className="flex flex-wrap gap-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span>✓</span>
                    <span>Unlimited AI Generation</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>✓</span>
                    <span>Save Unlimited Drafts</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>✓</span>
                    <span>Priority Support</span>
                  </div>
                </div>
              </div>
              <Link
                href="/upgrade"
                className="px-6 py-3 bg-white text-[#2B2B6F] rounded-lg font-bold hover:bg-gray-100 transition-all shadow-md hover:shadow-lg whitespace-nowrap"
              >
                Upgrade Now
              </Link>
            </div>
          </div>
        )}

        {/* Pro Status Badge */}
        {isPaidUser && (
          <div className="mb-8 bg-white dark:bg-[#252540] rounded-xl p-4 shadow-sm border-2 border-[#22AEAF]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white text-sm rounded-full font-bold">
                  PRO
                </span>
                <span className="text-[#2B2B6F] dark:text-white font-medium">
                  You have full access to all features
                </span>
              </div>
              <Link
                href="/subscription"
                className="text-sm text-[#22AEAF] hover:underline"
              >
                Manage Subscription
              </Link>
            </div>
          </div>
        )}

        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-3xl font-bold mb-2 text-[#2B2B6F] dark:text-white">Dashboard</h2>
            <p className="text-[#74739E] dark:text-[#9493b8]">Create and manage your LinkedIn posts</p>
          </div>
          <div className="flex gap-3">
            <Link
              href="/format"
              className="px-6 py-3 border-2 border-[#22AEAF] text-[#22AEAF] rounded-lg font-medium hover:bg-[#22AEAF] hover:text-white transition-all shadow-sm hover:shadow-md"
            >
              Format Tool
            </Link>
            <Link
              href="/generate"
              className={`px-6 py-3 rounded-lg font-medium transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5 ${
                isPaidUser
                  ? 'bg-[#22AEAF] text-white hover:bg-[#1d9899]'
                  : 'bg-[#74739E]/20 text-[#74739E] dark:text-[#9493b8] cursor-pointer hover:bg-[#74739E]/30'
              }`}
            >
              {isPaidUser ? 'Generate Post' : '🔒 Generate (Pro)'}
            </Link>
          </div>
        </div>

        {/* Tabs */}
        {isPaidUser && (
          <div className="flex gap-2 mb-6 border-b border-[#74739E]/20">
            <button
              onClick={() => setActiveTab('drafts')}
              className={`px-6 py-3 font-medium transition-all ${
                activeTab === 'drafts'
                  ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
              }`}
            >
              Saved Drafts ({posts.length})
            </button>
            <button
              onClick={() => setActiveTab('scheduled')}
              className={`px-6 py-3 font-medium transition-all ${
                activeTab === 'scheduled'
                  ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
              }`}
            >
              Scheduled Posts ({scheduledPosts.filter(p => p.status === 'pending').length})
            </button>
            <Link
              href="/schedule"
              className="ml-auto px-6 py-3 bg-[#22AEAF] text-white rounded-t-lg font-medium hover:bg-[#1d9899] transition-all flex items-center gap-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              Calendar View
            </Link>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="loader mx-auto mb-4"></div>
              <p className="text-[#74739E] dark:text-[#9493b8]">Loading your posts...</p>
            </div>
          </div>
        ) : activeTab === 'scheduled' ? (
          <div>
            <ScheduledPostsList
              scheduledPosts={scheduledPosts}
              onDelete={handleDeleteScheduledPost}
              onEdit={handleEditScheduledPost}
            />
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-[#252540] rounded-xl shadow-sm">
            <p className="text-[#74739E] dark:text-[#9493b8] mb-4">
              {isPaidUser 
                ? 'No posts yet. Create your first one!' 
                : 'No saved posts. Upgrade to Pro to save drafts!'}
            </p>
            <div className="flex gap-3 justify-center">
              <Link
                href="/format"
                className="inline-block px-6 py-3 border-2 border-[#22AEAF] text-[#22AEAF] rounded-lg font-medium hover:bg-[#22AEAF] hover:text-white transition-all shadow-sm"
              >
                Try Free Formatting
              </Link>
              {isPaidUser ? (
                <Link
                  href="/generate"
                  className="inline-block px-6 py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] transition-all shadow-md hover:shadow-lg"
                >
                  Generate Post
                </Link>
              ) : (
                <Link
                  href="/upgrade"
                  className="inline-block px-6 py-3 bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white rounded-lg font-medium hover:shadow-lg transition-all"
                >
                  Upgrade to Pro
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-4">
            {posts.map((post) => {
              const firstLine = post.formattedContent.split('\n')[0].trim();
              const restOfContent = post.formattedContent.split('\n').slice(1).join('\n').trim();
              
              return (
                <div key={post.id} className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-sm hover:shadow-md transition-all border border-[#74739E]/10">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <Link href={`/dashboard/post/${post.id}`}>
                        <h3 className="text-base font-semibold text-[#2B2B6F] dark:text-white mb-1 hover:text-[#22AEAF] transition-colors cursor-pointer line-clamp-1">
                          {firstLine || 'Untitled Post'}
                        </h3>
                      </Link>
                      <div className="text-xs text-[#74739E] dark:text-[#9493b8]">
                        {new Date(post.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(post.id)}
                      className="text-sm text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors ml-4"
                    >
                      Delete
                    </button>
                  </div>
                  <Link href={`/dashboard/post/${post.id}`}>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8] line-clamp-2 whitespace-pre-wrap leading-relaxed cursor-pointer hover:text-[#2B2B6F] dark:hover:text-white transition-colors">
                      {restOfContent || firstLine}
                    </p>
                  </Link>
                </div>
              );
            })}
          </div>
        )}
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

      {/* Schedule Modal for Editing */}
      {editingScheduledPost && (
        <SchedulePostModal
          isOpen={showScheduleModal}
          onClose={() => {
            setShowScheduleModal(false);
            setEditingScheduledPost(null);
          }}
          postContent={editingScheduledPost.postContent}
          onSchedule={handleUpdateScheduledPost}
        />
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-[#74739E] dark:text-[#9493b8]">Loading dashboard...</p>
        </div>
      </div>
    }>
      <DashboardContent />
    </Suspense>
  );
}
