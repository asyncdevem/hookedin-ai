'use client';

import { useState, useEffect } from 'react';
import { Calendar, PenSquare } from 'lucide-react';
import MediaUpload from './MediaUpload';
import { Modal, Notice, Field, buttonClass, inputClass, textareaClass, cx } from '@/components/ui/primitives';

interface MediaData {
  type: 'image' | 'video' | 'document' | 'article';
  url: string;
  title?: string;
  description?: string;
  thumbnail?: string;
}

interface ScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  linkedInAccountId?: string | null;
  onSuccess?: () => void;
  initialDate?: Date;
  initialContent?: string;
  initialMedia?: MediaData | null;
  editingPostId?: string;
}

const LINKEDIN_LIMIT = 3000;

/** yyyy-mm-dd and hh:mm in the browser's local time zone. */
function toLocalParts(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}

/** Next quarter hour at least 30 minutes from now. */
function defaultSlot(): Date {
  const d = new Date(Date.now() + 30 * 60_000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  return d;
}

export default function ScheduleModal({
  isOpen,
  onClose,
  linkedInAccountId = null,
  onSuccess,
  initialDate,
  initialContent = '',
  initialMedia = null,
  editingPostId,
}: ScheduleModalProps) {
  const [postContent, setPostContent] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [media, setMedia] = useState<MediaData | null>(null);
  const [mediaTouched, setMediaTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showWriter, setShowWriter] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    // Editing keeps the saved time. A day picked on the calendar defaults to
    // 9:00 that day (or the next free slot if it is today).
    let slot: Date;
    if (editingPostId && initialDate) {
      slot = new Date(initialDate);
    } else if (initialDate) {
      slot = new Date(initialDate);
      slot.setHours(9, 0, 0, 0);
      if (slot <= new Date()) slot = defaultSlot();
    } else {
      slot = defaultSlot();
    }
    const parts = toLocalParts(slot);
    setScheduledDate(parts.date);
    setScheduledTime(parts.time);
    setPostContent(initialContent);
    setMedia(initialMedia);
    setMediaTouched(false);
    setError('');
    setShowWriter(false);
    setAiTopic('');
    // initialMedia identity can change every render; content/date/id define a new session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialContent, initialDate, editingPostId]);

  if (!isOpen) return null;

  const scheduledFor = scheduledDate && scheduledTime ? new Date(`${scheduledDate}T${scheduledTime}`) : null;
  const inPast = !!scheduledFor && scheduledFor <= new Date();
  const tooLong = postContent.length > LINKEDIN_LIMIT;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const minDate = toLocalParts(new Date()).date;

  const handleGenerate = async () => {
    if (!aiTopic.trim()) return;
    setGenerating(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ topic: aiTopic.trim(), postType: 'educational', tone: 'professional', length: 'medium' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not write the post');
      setPostContent(data.formattedContent);
      setShowWriter(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not write the post');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!postContent.trim()) return setError('Write the post first.');
    if (!scheduledFor) return setError('Choose a date and time.');
    if (inPast) return setError('Choose a time in the future.');

    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      // When editing, only send attachment fields if the user changed them,
      // so an untouched attachment is kept.
      const mediaFields =
        !editingPostId || mediaTouched
          ? {
              hasMedia: !!media,
              mediaType: media?.type ?? null,
              mediaUrl: media?.url ?? null,
              mediaTitle: media?.title ?? null,
              mediaDescription: media?.description ?? null,
            }
          : {};

      const res = await fetch(editingPostId ? `/api/schedule/${editingPostId}` : '/api/schedule/create', {
        method: editingPostId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          postContent,
          scheduledFor: scheduledFor.toISOString(),
          linkedInAccountId,
          ...mediaFields,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 402 || data.code === 'plan_limit') {
          throw new Error(data.error || 'Monthly scheduling limit reached. Upgrade your plan to schedule more posts.');
        }
        throw new Error(data.error || `Could not ${editingPostId ? 'update' : 'schedule'} the post`);
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  const when = scheduledFor && !inPast
    ? scheduledFor.toLocaleString(undefined, { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : null;

  return (
    <Modal
      title={editingPostId ? 'Edit scheduled post' : 'Schedule a post'}
      description={
        linkedInAccountId
          ? 'Publishes from the LinkedIn profile selected on your dashboard.'
          : 'Publishes from your primary LinkedIn profile.'
      }
      onClose={onClose}
      busy={saving || generating}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className={buttonClass('secondary')}>
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || generating || !postContent.trim() || tooLong || inPast}
            className={buttonClass('primary')}
          >
            <Calendar className="w-4 h-4" aria-hidden />
            {saving ? 'Saving…' : editingPostId ? 'Save changes' : 'Schedule'}
          </button>
        </>
      }
    >
      {error && (
        <Notice tone="error" onDismiss={() => setError('')}>
          {error}
        </Notice>
      )}

      {showWriter ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2">
          <label htmlFor="schedule-topic" className="block text-sm font-medium text-slate-900 dark:text-white">
            What should the post be about?
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="schedule-topic"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
              placeholder="e.g. What I look for in a first sales hire"
              className={inputClass}
            />
            <button type="button" onClick={handleGenerate} disabled={generating || !aiTopic.trim()} className={buttonClass('primary')}>
              {generating ? 'Writing…' : 'Write'}
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Uses 1 credit and replaces the text below.</p>
        </div>
      ) : (
        !editingPostId && (
          <button type="button" onClick={() => setShowWriter(true)} className={cx(buttonClass('ghost', 'sm'), '-ml-3 text-[#0a66c2]')}>
            <PenSquare className="w-3.5 h-3.5" aria-hidden />
            Write it with AI
          </button>
        )
      )}

      <Field
        label="Post"
        htmlFor="schedule-content"
        hint={
          <span className={cx('tabular-nums', tooLong && 'text-red-700 dark:text-red-400')}>
            {postContent.length.toLocaleString()} / {LINKEDIN_LIMIT.toLocaleString()} characters
          </span>
        }
      >
        <textarea
          id="schedule-content"
          value={postContent}
          onChange={(e) => setPostContent(e.target.value)}
          placeholder="Write or paste your LinkedIn post"
          rows={9}
          className={cx(textareaClass, 'leading-relaxed')}
        />
      </Field>

      <div>
        <span className="block mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">Attachment</span>
        <MediaUpload
          value={media}
          onChange={(m) => {
            setMedia(m);
            setMediaTouched(true);
          }}
        />
        {editingPostId && !mediaTouched && !media && (
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Any existing attachment is kept unless you add a new one.</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" htmlFor="schedule-date" required>
          <input
            id="schedule-date"
            type="date"
            value={scheduledDate}
            min={minDate}
            onChange={(e) => setScheduledDate(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Time" htmlFor="schedule-time" required>
          <input
            id="schedule-time"
            type="time"
            value={scheduledTime}
            step={300}
            onChange={(e) => setScheduledTime(e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>
      <p className={cx('text-sm', inPast ? 'text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-slate-300')} role="status">
        {inPast ? 'That time has already passed.' : when ? `Goes live ${when} (${timeZone}).` : 'Choose when it should go live.'}
      </p>
    </Modal>
  );
}
