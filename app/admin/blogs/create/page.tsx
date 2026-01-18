'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, Upload, X } from 'lucide-react';

export default function CreateBlogPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    published: false,
  });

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
  }, [router]);

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  };

  const handleTitleChange = (title: string) => {
    setFormData({
      ...formData,
      title,
      slug: generateSlug(title),
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5MB');
      return;
    }

    setImageFile(file);
    setError('');

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e: React.FormEvent, publish: boolean) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('title', formData.title);
      formDataToSend.append('slug', formData.slug);
      formDataToSend.append('excerpt', formData.excerpt);
      formDataToSend.append('content', formData.content);
      formDataToSend.append('published', publish.toString());
      
      if (imageFile) {
        formDataToSend.append('coverImage', imageFile);
      }

      const res = await fetch('/api/admin/blogs', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formDataToSend,
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Failed to create blog');
        setLoading(false);
        return;
      }

      router.push('/admin/blogs');
    } catch {
      setError('Failed to create blog');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540]">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <Link
            href="/admin/blogs"
            className="inline-flex items-center gap-2 text-[#74739E] hover:text-[#22AEAF] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Blogs
          </Link>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-8">
          Create New Blog Post
        </h1>

        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <form className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              Title
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#22AEAF] bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white"
              placeholder="Enter blog title"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              Slug
            </label>
            <input
              type="text"
              value={formData.slug}
              onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#22AEAF] bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white"
              placeholder="blog-post-url"
              required
            />
            <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
              URL: /blog/{formData.slug || 'your-slug'}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              Excerpt
            </label>
            <textarea
              value={formData.excerpt}
              onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
              rows={3}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#22AEAF] bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white resize-none"
              placeholder="Brief description for blog listing"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              Cover Image (optional)
            </label>
            
            {!imagePreview ? (
              <div className="relative">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                  id="cover-image"
                />
                <label
                  htmlFor="cover-image"
                  className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-[#74739E]/30 rounded-lg hover:border-[#22AEAF] transition-colors bg-white dark:bg-[#252540]"
                >
                  <Upload className="w-12 h-12 text-[#74739E] mb-2" />
                  <span className="text-sm text-[#74739E] dark:text-[#9493b8]">
                    Click to upload image
                  </span>
                  <span className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                    Max size: 5MB
                  </span>
                </label>
              </div>
            ) : (
              <div className="relative">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-64 object-cover rounded-lg"
                />
                <button
                  type="button"
                  onClick={removeImage}
                  className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              Content
            </label>
            <textarea
              value={formData.content}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              rows={15}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#22AEAF] bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white resize-none font-mono text-sm"
              placeholder="Write your blog content here (supports markdown)"
              required
            />
          </div>

          <div className="flex gap-4 pt-4">
            <button
              type="button"
              onClick={(e) => handleSubmit(e, false)}
              disabled={loading}
              className="flex-1 px-6 py-3 border-2 border-[#2B2B6F] text-[#2B2B6F] dark:text-white dark:border-white rounded-lg font-medium hover:bg-[#2B2B6F] hover:text-white dark:hover:bg-white dark:hover:text-[#2B2B6F] transition-all disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save as Draft'}
            </button>
            <button
              type="button"
              onClick={(e) => handleSubmit(e, true)}
              disabled={loading}
              className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-[#22AEAF] text-white rounded-lg font-medium hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              {loading ? 'Publishing...' : 'Publish Now'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
