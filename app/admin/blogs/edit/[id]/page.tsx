'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, Upload, X } from 'lucide-react';

interface Blog {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  imageType?: string;
  published: boolean;
}

export default function EditBlogPage() {
  const router = useRouter();
  const params = useParams();
  const blogId = params.id as string;
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState<Blog | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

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

    fetchBlog(token);
  }, [router, blogId]);

  const fetchBlog = async (token: string) => {
    try {
      const res = await fetch(`/api/admin/blogs/${blogId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (!res.ok) {
        setError('Failed to load blog');
        setLoading(false);
        return;
      }

      const data = await res.json();
      setFormData(data);
      
      // Set existing image preview if available
      if (data.imageType) {
        setImagePreview(`/api/blogs/${data.slug}/image`);
      }
    } catch {
      setError('Failed to load blog');
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5MB');
      return;
    }

    setImageFile(file);
    setRemoveImage(false);
    setError('');

    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(true);
  };

  const handleSubmit = async (e: React.FormEvent, publish?: boolean) => {
    e.preventDefault();
    if (!formData) return;

    setSaving(true);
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
      formDataToSend.append('published', (publish !== undefined ? publish : formData.published).toString());
      
      if (imageFile) {
        formDataToSend.append('coverImage', imageFile);
      } else if (removeImage) {
        formDataToSend.append('removeImage', 'true');
      }

      const res = await fetch(`/api/admin/blogs/${blogId}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formDataToSend,
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Failed to update blog');
        setSaving(false);
        return;
      }

      router.push('/admin/blogs');
    } catch {
      setError('Failed to update blog');
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#1a1a2e]">
        <div className="loader"></div>
      </div>
    );
  }

  if (!formData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#1a1a2e]">
        <div className="text-red-600">Blog not found</div>
      </div>
    );
  }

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
          Edit Blog Post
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
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#22AEAF] bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white"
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
              required
            />
            <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
              URL: /blog/{formData.slug}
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
                  onClick={handleRemoveImage}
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
              required
            />
          </div>

          <div className="flex gap-4 pt-4">
            <button
              type="button"
              onClick={(e) => handleSubmit(e, false)}
              disabled={saving}
              className="flex-1 px-6 py-3 border-2 border-[#2B2B6F] text-[#2B2B6F] dark:text-white dark:border-white rounded-lg font-medium hover:bg-[#2B2B6F] hover:text-white dark:hover:bg-white dark:hover:text-[#2B2B6F] transition-all disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save as Draft'}
            </button>
            <button
              type="button"
              onClick={(e) => handleSubmit(e, true)}
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-[#22AEAF] text-white rounded-lg font-medium hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              {saving ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
