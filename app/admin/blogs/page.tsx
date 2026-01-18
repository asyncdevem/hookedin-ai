'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Pencil, Trash2, Plus, Eye, EyeOff } from 'lucide-react';

interface Blog {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  published: boolean;
  createdAt: string;
  author: {
    name?: string;
    email: string;
  };
}

export default function AdminBlogsPage() {
  const router = useRouter();
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    
    if (!token || !user) {
      router.push('/login');
      return;
    }

    const userData = JSON.parse(user);
    if (userData.role !== 'admin') {
      router.push('/dashboard');
      return;
    }

    fetchBlogs(token);
  }, [router]);

  const fetchBlogs = async (token: string) => {
    try {
      const res = await fetch('/api/admin/blogs', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (!res.ok) {
        setError('Failed to load blogs');
        setLoading(false);
        return;
      }

      const data = await res.json();
      setBlogs(data);
    } catch {
      setError('Failed to load blogs');
    } finally {
      setLoading(false);
    }
  };

  const togglePublish = async (blogId: string, currentStatus: boolean) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const res = await fetch(`/api/admin/blogs/${blogId}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ published: !currentStatus }),
      });

      if (res.ok) {
        fetchBlogs(token);
      }
    } catch {
      alert('Failed to update blog status');
    }
  };

  const deleteBlog = async (blogId: string) => {
    if (!confirm('Are you sure you want to delete this blog?')) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const res = await fetch(`/api/admin/blogs/${blogId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        fetchBlogs(token);
      }
    } catch {
      alert('Failed to delete blog');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#1a1a2e]">
        <div className="text-[#74739E] dark:text-[#9493b8]">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-[#2B2B6F] dark:text-white">Blog Management</h1>
          <div className="flex gap-4">
            <Link href="/admin" className="text-sm text-[#74739E] hover:text-[#22AEAF] transition-colors">
              Dashboard
            </Link>
            <Link href="/admin/users" className="text-sm text-[#74739E] hover:text-[#22AEAF] transition-colors">
              Users
            </Link>
            <Link href="/dashboard" className="text-sm text-[#74739E] hover:text-[#22AEAF] transition-colors">
              User View
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-3xl font-bold text-[#2B2B6F] dark:text-white">Blogs</h2>
            <p className="text-[#74739E] dark:text-[#9493b8] mt-2">
              Manage blog posts and content
            </p>
          </div>
          <Link
            href="/admin/blogs/create"
            className="flex items-center gap-2 px-6 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg"
          >
            <Plus className="w-5 h-5" />
            Create Blog
          </Link>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        {blogs.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-[#74739E] dark:text-[#9493b8] mb-4">No blogs yet</p>
            <Link
              href="/admin/blogs/create"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#2B2B6F] text-white rounded-lg hover:bg-[#1f1f52] transition-all"
            >
              <Plus className="w-5 h-5" />
              Create Your First Blog
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {blogs.map((blog) => (
              <div
                key={blog.id}
                className="bg-[#F8F9FA] dark:bg-[#252540] rounded-lg p-6 border border-[#74739E]/20 hover:border-[#22AEAF]/50 transition-all"
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-xl font-semibold text-[#2B2B6F] dark:text-white">
                        {blog.title}
                      </h3>
                      <span
                        className={`px-3 py-1 text-xs font-medium rounded-full ${
                          blog.published
                            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                        }`}
                      >
                        {blog.published ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <p className="text-[#74739E] dark:text-[#9493b8] mb-3">
                      {blog.excerpt}
                    </p>
                    <div className="flex items-center gap-4 text-sm text-[#74739E] dark:text-[#9493b8]">
                      <span>/{blog.slug}</span>
                      <span>•</span>
                      <span>By {blog.author.name || blog.author.email}</span>
                      <span>•</span>
                      <span>{new Date(blog.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => togglePublish(blog.id, blog.published)}
                      className="p-2 text-[#74739E] hover:text-[#22AEAF] hover:bg-white dark:hover:bg-[#1a1a2e] rounded-lg transition-all"
                      title={blog.published ? 'Unpublish' : 'Publish'}
                    >
                      {blog.published ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                    <Link
                      href={`/admin/blogs/edit/${blog.id}`}
                      className="p-2 text-[#74739E] hover:text-[#22AEAF] hover:bg-white dark:hover:bg-[#1a1a2e] rounded-lg transition-all"
                      title="Edit"
                    >
                      <Pencil className="w-5 h-5" />
                    </Link>
                    <button
                      onClick={() => deleteBlog(blog.id)}
                      className="p-2 text-[#74739E] hover:text-red-600 hover:bg-white dark:hover:bg-[#1a1a2e] rounded-lg transition-all"
                      title="Delete"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
