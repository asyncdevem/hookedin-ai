'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Post {
  id: string;
  title?: string;
  formattedContent: string;
  createdAt: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [postToDelete, setPostToDelete] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (!token) {
      router.push('/login');
      return;
    }

    if (userStr) {
      const user = JSON.parse(userStr);
      setIsAdmin(user.role === 'admin');
    }

    fetchPosts(token);
  }, [router]);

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

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-[#2B2B6F] dark:text-white">HookedIn</h1>
          <div className="flex gap-4 items-center">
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
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-3xl font-bold mb-2 text-[#2B2B6F] dark:text-white">Dashboard</h2>
            <p className="text-[#74739E] dark:text-[#9493b8]">Create and manage your LinkedIn posts</p>
          </div>
          <Link
            href="/generate"
            className="px-6 py-3 bg-[#22AEAF] text-white rounded-lg font-medium hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
          >
            Create New Post
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="loader mx-auto mb-4"></div>
              <p className="text-[#74739E] dark:text-[#9493b8]">Loading your posts...</p>
            </div>
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-[#252540] rounded-xl shadow-sm">
            <p className="text-[#74739E] dark:text-[#9493b8] mb-4">No posts yet. Create your first one!</p>
            <Link
              href="/generate"
              className="inline-block px-6 py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] transition-all shadow-md hover:shadow-lg"
            >
              Generate Post
            </Link>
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
    </div>
  );
}
