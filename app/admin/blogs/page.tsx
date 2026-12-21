'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Pencil, Trash2, ExternalLink } from 'lucide-react';
import {
  PageHeader,
  Panel,
  Badge,
  Tabs,
  Loading,
  EmptyState,
  Notice,
  buttonClass,
  cx,
} from '@/components/admin/ui';
import { useAdminFeedback } from '@/components/admin/feedback';
import { adminFetch, errorMessage, formatDate } from '@/lib/admin-client';

interface Blog {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  published: boolean;
  createdAt: string;
  author: { name?: string | null; email: string };
}

type Filter = 'all' | 'published' | 'draft';

export default function AdminBlogsPage() {
  const { toast, confirm } = useAdminFeedback();
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch('/api/admin/blogs');
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not load posts.'));
      setBlogs(await res.json());
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load posts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const togglePublish = async (blog: Blog) => {
    setBusyId(blog.id);
    try {
      const res = await adminFetch(`/api/admin/blogs/${blog.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ published: !blog.published }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not update post.'));
      setBlogs((list) => list.map((b) => (b.id === blog.id ? { ...b, published: !blog.published } : b)));
      toast(blog.published ? 'Moved to drafts' : 'Published');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not update post.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (blog: Blog) => {
    const ok = await confirm({
      title: `Delete “${blog.title}”?`,
      description: blog.published ? 'The post is live. Its URL will stop working.' : 'This cannot be undone.',
      confirmLabel: 'Delete post',
    });
    if (!ok) return;
    setBusyId(blog.id);
    try {
      const res = await adminFetch(`/api/admin/blogs/${blog.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await errorMessage(res, 'Could not delete post.'));
      setBlogs((list) => list.filter((b) => b.id !== blog.id));
      toast('Post deleted');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not delete post.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const published = blogs.filter((b) => b.published).length;
  const visible = blogs.filter((b) =>
    filter === 'published' ? b.published : filter === 'draft' ? !b.published : true
  );

  const newButton = (
    <Link href="/admin/blogs/create" className={buttonClass('primary')}>
      <Plus className="w-4 h-4" aria-hidden />
      New post
    </Link>
  );

  return (
    <>
      <PageHeader title="Blog" description="Articles published at /blog." actions={blogs.length > 0 ? newButton : undefined} />

      {loading ? (
        <Loading label="Loading posts…" />
      ) : loadError ? (
        <Notice tone="error">
          {loadError}{' '}
          <button onClick={load} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </Notice>
      ) : blogs.length === 0 ? (
        <Panel padded={false}>
          <EmptyState title="No posts yet" description="Write your first article for the public blog." action={newButton} />
        </Panel>
      ) : (
        <Panel padded={false}>
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <Tabs
              label="Filter posts"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All', count: blogs.length },
                { value: 'published', label: 'Published', count: published },
                { value: 'draft', label: 'Drafts', count: blogs.length - published },
              ]}
            />
          </div>
          {visible.length === 0 ? (
            <EmptyState title="No posts in this view" />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {visible.map((blog) => (
                <li key={blog.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/admin/blogs/edit/${blog.id}`}
                        className="font-medium text-slate-900 dark:text-white hover:text-[#0a66c2] truncate"
                      >
                        {blog.title}
                      </Link>
                      {blog.published ? <Badge tone="green">Published</Badge> : <Badge>Draft</Badge>}
                    </div>
                    {blog.excerpt && (
                      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400 line-clamp-1">{blog.excerpt}</p>
                    )}
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      /blog/{blog.slug} · {blog.author.name || blog.author.email} · {formatDate(blog.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => togglePublish(blog)}
                      disabled={busyId === blog.id}
                      className={buttonClass('ghost', 'sm')}
                    >
                      {blog.published ? 'Unpublish' : 'Publish'}
                    </button>
                    {blog.published && (
                      <a
                        href={`/blog/${blog.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonClass('ghost', 'sm')}
                        aria-label={`View ${blog.title}`}
                        title="View live post"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <Link
                      href={`/admin/blogs/edit/${blog.id}`}
                      className={buttonClass('ghost', 'sm')}
                      aria-label={`Edit ${blog.title}`}
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => remove(blog)}
                      disabled={busyId === blog.id}
                      className={cx(buttonClass('ghost', 'sm'), 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30')}
                      aria-label={`Delete ${blog.title}`}
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </>
  );
}
