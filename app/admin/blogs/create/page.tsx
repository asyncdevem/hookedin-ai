'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/admin/ui';
import { useAdminFeedback } from '@/components/admin/feedback';
import BlogForm, { type BlogSubmit } from '@/components/admin/BlogForm';
import { adminFetch, errorMessage } from '@/lib/admin-client';

export default function CreateBlogPage() {
  const router = useRouter();
  const { toast } = useAdminFeedback();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async ({ values, published, imageFile }: BlogSubmit) => {
    setSaving(true);
    setError('');
    try {
      const body = new FormData();
      body.append('title', values.title);
      body.append('slug', values.slug);
      body.append('excerpt', values.excerpt);
      body.append('content', values.content);
      body.append('published', String(published));
      if (imageFile) body.append('coverImage', imageFile);

      const res = await adminFetch('/api/admin/blogs', { method: 'POST', body });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not create the post.'));
      toast(published ? 'Post published' : 'Draft saved');
      router.push('/admin/blogs');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the post.');
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="New post" back={{ href: '/admin/blogs', label: 'Blog' }} />
      <BlogForm
        mode="create"
        initial={{ title: '', slug: '', excerpt: '', content: '' }}
        saving={saving}
        error={error}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
