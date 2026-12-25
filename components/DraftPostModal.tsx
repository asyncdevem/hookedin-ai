'use client';

import { useState, useEffect } from 'react';
import { Save, Send, Calendar, PenSquare } from 'lucide-react';
import MediaUpload from './MediaUpload';
import { Modal, Notice, Field, buttonClass, inputClass, textareaClass, cx } from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';

interface MediaData {
  type: 'image' | 'video' | 'document' | 'article';
  url: string;
  title?: string;
  description?: string;
  thumbnail?: string;
}

interface DraftPostModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialContent?: string;
  initialTitle?: string;
  linkedInAccountId?: string | null;
  onRefresh?: () => void;
  onSchedule?: (content: string, media: MediaData | null) => void;
}

const LINKEDIN_LIMIT = 3000;

export default function DraftPostModal({
  isOpen,
  onClose,
  initialContent = '',
  initialTitle = '',
  linkedInAccountId = null,
  onRefresh,
  onSchedule,
}: DraftPostModalProps) {
  const { toast, confirm } = useFeedback();
  const [postContent, setPostContent] = useState(initialContent);
  const [title, setTitle] = useState(initialTitle);
  const [saving, setSaving] = useState(false);
  const [posting, setPosting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [media, setMedia] = useState<MediaData | null>(null);
  const [topic, setTopic] = useState('');
  const [showWriter, setShowWriter] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPostContent(initialContent);
      setTitle(initialTitle);
      setError('');
      setMedia(null);
      setTopic('');
      setShowWriter(false);
    }
  }, [isOpen, initialContent, initialTitle]);

  if (!isOpen) return null;

  const busy = saving || posting || generating;
  const tooLong = postContent.length > LINKEDIN_LIMIT;
  const empty = !postContent.trim();

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    setGenerating(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ topic: topic.trim(), postType: 'educational', tone: 'professional', length: 'medium' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not write the post');
      setPostContent(data.formattedContent);
      if (!title) setTitle(topic.slice(0, 80));
      setShowWriter(false);
      if (typeof data.generationsUsed === 'number' && typeof data.generationsLimit === 'number') {
        try {
          const user = JSON.parse(localStorage.getItem('user') || '{}');
          localStorage.setItem(
            'user',
            JSON.stringify({
              ...user,
              usage: {
                ...(user.usage || {}),
                aiGenerations: {
                  ...(user.usage?.aiGenerations || {}),
                  used: data.generationsUsed,
                  limit: data.generationsLimit,
                },
              },
            })
          );
          window.dispatchEvent(new Event('storage'));
        } catch {
          // Ignore malformed cache
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not write the post');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: title.trim() || 'Untitled post',
          rawContent: postContent,
          formattedContent: postContent,
          linkedInAccountId,
          hasMedia: !!media,
          mediaType: media?.type,
          mediaUrl: media?.url,
          mediaTitle: media?.title,
          mediaDescription: media?.description,
          mediaThumbnail: media?.thumbnail,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save the draft');
      toast('Draft saved');
      onRefresh?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the draft');
    } finally {
      setSaving(false);
    }
  };

  const handlePostNow = async () => {
    const ok = await confirm({
      title: 'Publish to LinkedIn now?',
      description: 'The post goes live publicly straight away.',
      confirmLabel: 'Publish now',
      tone: 'primary',
    });
    if (!ok) return;

    setPosting(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/linkedin/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          content: postContent,
          visibility: 'PUBLIC',
          media: media || undefined,
          linkedInAccountId: linkedInAccountId || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not publish. Check your LinkedIn connection in Settings.');
      toast(data.accountName ? `Published to ${data.accountName}'s LinkedIn` : 'Published to LinkedIn');
      onRefresh?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish');
    } finally {
      setPosting(false);
    }
  };

  return (
    <Modal
      title="New post"
      description="Write or paste a post, then save it, schedule it or publish it."
      onClose={onClose}
      busy={busy}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={cx(buttonClass('ghost'), 'sm:mr-auto')}>
            Cancel
          </button>
          <button type="button" onClick={handleSaveDraft} disabled={busy || empty || tooLong} className={buttonClass('secondary')}>
            <Save className="w-4 h-4" aria-hidden />
            {saving ? 'Saving…' : 'Save draft'}
          </button>
          {onSchedule && (
            <button
              type="button"
              onClick={() => {
                onSchedule(postContent, media);
                onClose();
              }}
              disabled={busy || empty || tooLong}
              className={buttonClass('secondary')}
            >
              <Calendar className="w-4 h-4" aria-hidden />
              Schedule
            </button>
          )}
          <button type="button" onClick={handlePostNow} disabled={busy || empty || tooLong} className={buttonClass('primary')}>
            <Send className="w-4 h-4" aria-hidden />
            {posting ? (media ? 'Uploading and publishing…' : 'Publishing…') : 'Publish'}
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
          <label htmlFor="draft-topic" className="block text-sm font-medium text-slate-900 dark:text-white">
            What should the post be about?
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="draft-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
              placeholder="e.g. Why I stopped doing weekly status meetings"
              className={inputClass}
            />
            <button type="button" onClick={handleGenerate} disabled={generating || !topic.trim()} className={buttonClass('primary')}>
              {generating ? 'Writing…' : 'Write'}
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Counts as 1 AI generation this month and replaces the text below. More options in{' '}
            <a href="/generate" className="text-[#0a66c2] hover:underline">
              AI Studio
            </a>
            .
          </p>
        </div>
      ) : (
        <button type="button" onClick={() => setShowWriter(true)} className={cx(buttonClass('ghost', 'sm'), '-ml-3 text-[#0a66c2]')}>
          <PenSquare className="w-3.5 h-3.5" aria-hidden />
          Write it with AI
        </button>
      )}

      <Field label="Title" htmlFor="draft-title" hint="Only you see this. It helps you find the draft later.">
        <input
          id="draft-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Hiring lessons"
          className={inputClass}
        />
      </Field>

      <Field
        label="Post"
        htmlFor="draft-content"
        hint={
          <span className={cx('tabular-nums', tooLong && 'text-red-700 dark:text-red-400')}>
            {postContent.length.toLocaleString()} / {LINKEDIN_LIMIT.toLocaleString()} characters
            {tooLong && ' · LinkedIn will reject posts this long'}
          </span>
        }
      >
        <textarea
          id="draft-content"
          value={postContent}
          onChange={(e) => setPostContent(e.target.value)}
          placeholder="Write or paste your LinkedIn post"
          rows={10}
          className={cx(textareaClass, 'leading-relaxed')}
        />
      </Field>

      <div>
        <span className="block mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">Attachment</span>
        <MediaUpload value={media} onChange={setMedia} />
      </div>
    </Modal>
  );
}
