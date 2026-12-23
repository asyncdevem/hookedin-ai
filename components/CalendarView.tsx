'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, Pencil, ExternalLink, Paperclip, Building2 } from 'lucide-react';
import DeletePostModal from './DeletePostModal';
import { Modal, Tabs, buttonClass, cx } from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';

export interface ScheduledPost {
  id: string;
  postContent: string;
  scheduledFor: string;
  status: 'pending' | 'posted' | 'failed' | 'cancelled';
  postAsPage: boolean;
  organizationName?: string | null;
  hasMedia: boolean;
  mediaUrl?: string | null;
  mediaType?: string | null;
  mediaTitle?: string | null;
  linkedinPostId?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}

interface CalendarViewProps {
  onScheduleClick?: (date: Date) => void;
  onPostClick?: (post: ScheduledPost) => void;
  onEditPost?: (post: ScheduledPost) => void;
  onDeletePost?: (postId: string) => void;
}

const STATUS = {
  pending: { label: 'Scheduled', badge: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300', bar: 'bg-amber-500' },
  posted: { label: 'Published', badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300', bar: 'bg-emerald-600' },
  failed: { label: 'Failed', badge: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300', bar: 'bg-red-600' },
  cancelled: { label: 'Cancelled', badge: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', bar: 'bg-slate-400' },
} as const;

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type ListFilter = 'upcoming' | 'posted' | 'failed';

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

function StatusBadge({ status }: { status: ScheduledPost['status'] }) {
  const s = STATUS[status] ?? STATUS.cancelled;
  return <span className={cx('px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap', s.badge)}>{s.label}</span>;
}

export default function CalendarView({ onScheduleClick, onPostClick, onEditPost, onDeletePost }: CalendarViewProps) {
  const { toast, confirm } = useFeedback();
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [view, setView] = useState<'month' | 'list'>('month');
  const [listFilter, setListFilter] = useState<ListFilter>('upcoming');
  const [openDay, setOpenDay] = useState<Date | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [postedToDelete, setPostedToDelete] = useState<ScheduledPost | null>(null);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch('/api/schedule/list', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setPosts(data.scheduledPosts || []);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const byDay = useMemo(() => {
    const map = new Map<string, ScheduledPost[]>();
    for (const p of posts) {
      const key = dayKey(new Date(p.scheduledFor));
      map.set(key, [...(map.get(key) ?? []), p]);
    }
    for (const list of map.values()) list.sort((a, b) => +new Date(a.scheduledFor) - +new Date(b.scheduledFor));
    return map;
  }, [posts]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const cells: Array<Date | null> = [];
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const removeLocally = (id: string) => {
    setPosts((list) => list.filter((p) => p.id !== id));
    onDeletePost?.(id);
  };

  const deleteScheduled = async (post: ScheduledPost) => {
    if (post.status === 'posted') {
      setPostedToDelete(post);
      return;
    }
    const ok = await confirm({
      title: 'Delete this scheduled post?',
      description: 'It will not be published. This cannot be undone.',
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    setDeletingId(post.id);
    try {
      const res = await fetch(`/api/schedule/${post.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not delete the post');
      removeLocally(post.id);
      toast('Scheduled post deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the post', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const deletePosted = async (deleteFrom: 'hookedin' | 'linkedin' | 'both') => {
    const post = postedToDelete;
    if (!post) return;
    const token = localStorage.getItem('token');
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
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not remove the post from HookedIn');
        removeLocally(post.id);
      }
      toast(deleteFrom === 'both' ? 'Deleted from LinkedIn and HookedIn' : deleteFrom === 'linkedin' ? 'Deleted from LinkedIn' : 'Removed from HookedIn');
      setPostedToDelete(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the post', 'error');
    }
  };

  const renderPostRow = (post: ScheduledPost, showDate = false) => {
    const editable = post.status !== 'posted';
    return (
      <li key={post.id} className="px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <span className="tabular-nums">
              {showDate
                ? new Date(post.scheduledFor).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                : timeOf(post.scheduledFor)}
            </span>
            <StatusBadge status={post.status} />
          </div>
          <div className="flex items-center gap-0.5 -mr-2">
            {post.status === 'posted' && post.linkedinPostId && (
              <a
                href={`https://www.linkedin.com/feed/update/${post.linkedinPostId}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass('ghost', 'sm')}
                aria-label="View on LinkedIn"
                title="View on LinkedIn"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            {editable && (
              <button
                onClick={() => {
                  setOpenDay(null);
                  onEditPost?.(post);
                }}
                className={buttonClass('ghost', 'sm')}
                aria-label="Edit post"
                title="Edit"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => deleteScheduled(post)}
              disabled={deletingId === post.id}
              className={cx(buttonClass('ghost', 'sm'), 'hover:!text-red-600')}
              aria-label="Delete post"
              title="Delete"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!editable) return;
            setOpenDay(null);
            (onPostClick ?? onEditPost)?.(post);
          }}
          className={cx('mt-2 block w-full text-left text-sm text-slate-800 dark:text-slate-200 line-clamp-3 whitespace-pre-wrap', editable && 'hover:text-[#0a66c2]')}
        >
          {post.postContent}
        </button>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          {post.postAsPage && post.organizationName && (
            <span className="inline-flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" aria-hidden />
              {post.organizationName}
            </span>
          )}
          {post.hasMedia && (
            <span className="inline-flex items-center gap-1">
              <Paperclip className="w-3.5 h-3.5" aria-hidden />
              Attachment
            </span>
          )}
        </div>
        {post.status === 'failed' && post.errorMessage && (
          <p className="mt-2 text-xs text-red-700 dark:text-red-400">{post.errorMessage}</p>
        )}
      </li>
    );
  };

  const now = Date.now();
  const listPosts = posts
    .filter((p) =>
      listFilter === 'upcoming'
        ? p.status === 'pending' && +new Date(p.scheduledFor) >= now - 60_000
        : listFilter === 'posted'
        ? p.status === 'posted'
        : p.status === 'failed'
    )
    .sort((a, b) =>
      listFilter === 'upcoming' ? +new Date(a.scheduledFor) - +new Date(b.scheduledFor) : +new Date(b.scheduledFor) - +new Date(a.scheduledFor)
    );

  const openDayPosts = openDay ? byDay.get(dayKey(openDay)) ?? [] : [];
  const openDayIsPast = openDay ? openDay < today : false;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {view === 'month' ? (
          <div className="flex items-center gap-2">
            <button onClick={() => setCurrentDate(new Date(year, month - 1, 1))} className={buttonClass('secondary', 'sm')} aria-label="Previous month">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="min-w-[9rem] text-center text-base font-semibold text-slate-900 dark:text-white" aria-live="polite">
              {currentDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h2>
            <button onClick={() => setCurrentDate(new Date(year, month + 1, 1))} className={buttonClass('secondary', 'sm')} aria-label="Next month">
              <ChevronRight className="w-4 h-4" />
            </button>
            <button onClick={() => setCurrentDate(new Date())} className={buttonClass('ghost', 'sm')}>
              Today
            </button>
          </div>
        ) : (
          <Tabs
            label="Filter posts"
            value={listFilter}
            onChange={setListFilter}
            options={[
              { value: 'upcoming', label: 'Upcoming', count: posts.filter((p) => p.status === 'pending' && +new Date(p.scheduledFor) >= now - 60_000).length },
              { value: 'posted', label: 'Published', count: posts.filter((p) => p.status === 'posted').length },
              { value: 'failed', label: 'Failed', count: posts.filter((p) => p.status === 'failed').length },
            ]}
          />
        )}
        <Tabs
          label="Calendar view"
          value={view}
          onChange={setView}
          options={[
            { value: 'month', label: 'Month' },
            { value: 'list', label: 'List' },
          ]}
        />
      </div>

      {loadError && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-200" role="alert">
          Could not load scheduled posts.{' '}
          <button onClick={fetchPosts} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </div>
      )}

      {view === 'month' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] overflow-hidden" aria-busy={loading}>
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800">
            {DAY_NAMES.map((d) => (
              <div key={d} className="py-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((date, i) => {
              if (!date) return <div key={`e-${i}`} className="min-h-16 sm:min-h-28 border-b border-r border-slate-100 dark:border-slate-800/70 bg-slate-50/50 dark:bg-slate-900/20" />;
              const dayPosts = byDay.get(dayKey(date)) ?? [];
              const isToday = +date === +today;
              const isPast = date < today;
              const clickable = !isPast || dayPosts.length > 0;
              return (
                <button
                  key={dayKey(date)}
                  type="button"
                  disabled={!clickable}
                  onClick={() => (dayPosts.length ? setOpenDay(date) : onScheduleClick?.(date))}
                  aria-label={`${date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}, ${dayPosts.length} post${dayPosts.length === 1 ? '' : 's'}`}
                  className={cx(
                    'group min-h-16 sm:min-h-28 p-1.5 sm:p-2 text-left align-top border-b border-r border-slate-100 dark:border-slate-800/70 transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0a66c2]',
                    clickable ? 'hover:bg-slate-50 dark:hover:bg-slate-800/40' : 'cursor-default',
                    isPast && 'bg-slate-50/50 dark:bg-slate-900/20'
                  )}
                >
                  <span
                    className={cx(
                      'inline-flex w-6 h-6 items-center justify-center rounded-full text-xs tabular-nums',
                      isToday ? 'bg-[#0a66c2] text-white font-semibold' : isPast ? 'text-slate-400' : 'text-slate-700 dark:text-slate-200'
                    )}
                  >
                    {date.getDate()}
                  </span>
                  {/* Mobile: dots. Larger screens: first two posts. */}
                  {dayPosts.length > 0 && (
                    <>
                      <span className="sm:hidden mt-1 flex gap-0.5">
                        {dayPosts.slice(0, 3).map((p) => (
                          <span key={p.id} className={cx('w-1.5 h-1.5 rounded-full', STATUS[p.status]?.bar ?? 'bg-slate-400')} />
                        ))}
                      </span>
                      <span className="hidden sm:block mt-1 space-y-1">
                        {dayPosts.slice(0, 2).map((p) => (
                          <span key={p.id} className="flex items-center gap-1.5 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-700 dark:text-slate-200">
                            <span className={cx('w-1 h-3 rounded-full shrink-0', STATUS[p.status]?.bar ?? 'bg-slate-400')} aria-hidden />
                            <span className="tabular-nums shrink-0">{timeOf(p.scheduledFor)}</span>
                            <span className="truncate">{p.postContent}</span>
                          </span>
                        ))}
                        {dayPosts.length > 2 && <span className="block text-[11px] text-slate-500 pl-1">+{dayPosts.length - 2} more</span>}
                      </span>
                    </>
                  )}
                  {!isPast && dayPosts.length === 0 && (
                    <span className="hidden sm:flex mt-1 items-center gap-1 text-[11px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Plus className="w-3 h-3" aria-hidden />
                      Schedule
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-4 px-4 py-3 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800">
            {(['pending', 'posted', 'failed'] as const).map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5">
                <span className={cx('w-2 h-2 rounded-full', STATUS[s].bar)} aria-hidden />
                {STATUS[s].label}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30]">
          {loading ? (
            <div className="py-16 flex justify-center" role="status" aria-label="Loading">
              <span className="w-5 h-5 border-2 border-[#0a66c2] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : listPosts.length === 0 ? (
            <div className="px-6 py-12 text-center flex flex-col items-center">
              <div className="mb-4 rounded-2xl bg-white p-2 border border-slate-100 dark:border-slate-700/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/illustrations/img_empty_calendar.jpg" alt="" className="w-44 h-32 object-contain mx-auto rounded-xl" />
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {listFilter === 'upcoming' ? 'Nothing scheduled yet.' : listFilter === 'posted' ? 'Nothing published yet.' : 'No failed posts.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {listPosts.map((p) => renderPostRow(p, true))}
            </ul>
          )}
        </div>
      )}

      {openDay && (
        <Modal
          title={openDay.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
          description={`${openDayPosts.length} post${openDayPosts.length === 1 ? '' : 's'}`}
          onClose={() => setOpenDay(null)}
          size="lg"
          footer={
            <>
              <button onClick={() => setOpenDay(null)} className={buttonClass('secondary')}>
                Close
              </button>
              {!openDayIsPast && (
                <button
                  onClick={() => {
                    const d = openDay;
                    setOpenDay(null);
                    onScheduleClick?.(d);
                  }}
                  className={buttonClass('primary')}
                >
                  <Plus className="w-4 h-4" aria-hidden />
                  Schedule on this day
                </button>
              )}
            </>
          }
        >
          <ul className="-mx-5 divide-y divide-slate-100 dark:divide-slate-800">
            {openDayPosts.map((p) => renderPostRow(p))}
          </ul>
        </Modal>
      )}

      {postedToDelete && (
        <DeletePostModal
          isOpen
          onClose={() => setPostedToDelete(null)}
          onDelete={deletePosted}
          postContent={postedToDelete.postContent}
          linkedinPostId={postedToDelete.linkedinPostId}
        />
      )}
    </div>
  );
}
