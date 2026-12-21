'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { PageHeader, Loading, Notice, Badge, buttonClass } from '@/components/admin/ui';
import { useAdminFeedback } from '@/components/admin/feedback';
import BlogForm, { type BlogSubmit } from '@/components/admin/BlogForm';
import { adminFetch, errorMessage } from '@/lib/admin-client';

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
  const { toast } = useAdminFeedback();
  const [blog, setBlog] = useState<Blog | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch(`/api/admin/blogs/${blogId}`);
      if (!res.ok) throw new Error(res.status === 404 ? 'This post no longer exists.' : await errorMessage(res, 'Could not load the post.'));
      setBlog(await res.json());
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load the post.');
    } finally {
      setLoading(false);
    }
  }, [blogId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async ({ values, published, imageFile, removeImage }: BlogSubmit) => {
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
      else if (removeImage) body.append('removeImage', 'true');

      const res = await adminFetch(`/api/admin/blogs/${blogId}`, { method: 'PATCH', body });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not save the post.'));
      toast(published && !blog?.published ? 'Post published' : !published && blog?.published ? 'Post unpublished' : 'Changes saved');
      router.push('/admin/blogs');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the post.');
      setSaving(false);
    }
  };

  const back = { href: '/admin/blogs', label: 'Blog' };

  if (loading) {
    return (
      <div className="max-w-3xl">
        <PageHeader title="Edit post" back={back} />
        <Loading label="Loading post…" />
      </div>
    );
  }

  if (loadError || !blog) {
    return (
      <div className="max-w-3xl">
        <PageHeader title="Edit post" back={back} />
        <Notice tone="error">{loadError || 'Could not load the post.'}</Notice>
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Edit post"
        back={back}
        actions={
          <div className="flex items-center gap-2">
            {blog.published ? <Badge tone="green">Published</Badge> : <Badge>Draft</Badge>}
            {blog.published && (
              <Link href={`/blog/${blog.slug}`} target="_blank" className={buttonClass('ghost', 'sm')}>
                View live
              </Link>
            )}
          </div>
        }
      />
      <BlogForm
        mode="edit"
        initial={{ title: blog.title, slug: blog.slug, excerpt: blog.excerpt ?? '', content: blog.content ?? '' }}
        initialPublished={blog.published}
        initialImageUrl={blog.imageType ? `/api/blogs/${blog.slug}/image` : null}
        saving={saving}
        error={error}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
