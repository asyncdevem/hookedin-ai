'use client';

import { useState, useEffect } from 'react';
import { X, Save, Sparkles, AlertCircle, Share2, Check, Calendar } from 'lucide-react';
import MediaUpload from './MediaUpload';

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

export default function DraftPostModal({
  isOpen,
  onClose,
  initialContent = '',
  initialTitle = '',
  linkedInAccountId = null,
  onRefresh,
  onSchedule,
}: DraftPostModalProps) {
  const [postContent, setPostContent] = useState(initialContent);
  const [title, setTitle] = useState(initialTitle);
  const [saving, setSaving] = useState(false);
  const [posting, setPosting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [media, setMedia] = useState<MediaData | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('');
  
  // Quick AI generation
  const [topic, setTopic] = useState('');
  const [showAIGeneration, setShowAIGeneration] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPostContent(initialContent);
      setTitle(initialTitle);
      setError('');
      setSuccess('');
      setMedia(null);
    }
  }, [isOpen, initialContent, initialTitle]);

  if (!isOpen) return null;

  const handleGeneratePost = async () => {
    if (!topic.trim()) {
      setError('Please enter a topic');
      return;
    }

    setGenerating(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          topic,
          postType: 'educational',
          tone: 'professional',
          length: 'medium',
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to generate post');
      }

      const data = await res.json();
      setPostContent(data.formattedContent);
      if (!title) setTitle(topic.slice(0, 50));
      setShowAIGeneration(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate post');
    } finally {
      setGenerating(false);
    }
  };

  const handleSchedule = () => {
    if (!postContent.trim()) {
      setError('Post content cannot be empty');
      return;
    }

    // Call the parent's schedule handler
    onSchedule?.(postContent, media);
    onClose();
  };

  const handleSaveDraft = async () => {
    if (!postContent.trim()) {
      setError('Post content cannot be empty');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim() || 'Untitled Post',
          rawContent: postContent,
          formattedContent: postContent,
          linkedInAccountId: linkedInAccountId,
          hasMedia: !!media,
          mediaType: media?.type,
          mediaUrl: media?.url,
          mediaTitle: media?.title,
          mediaDescription: media?.description,
          mediaThumbnail: media?.thumbnail,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save draft');
      }

      setSuccess('Draft saved successfully!');
      onRefresh?.();
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft');
    } finally {
      setSaving(false);
    }
  };

  const handlePostNow = async () => {
    if (!postContent.trim()) {
      setError('Post content cannot be empty');
      return;
    }

    setPosting(true);
    setError('');
    setLoadingMessage('Preparing your post...');

    try {
      const token = localStorage.getItem('token');
      
      if (media) {
        setLoadingMessage('Uploading image to LinkedIn...');
      }
      
      const res = await fetch('/api/linkedin/post', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          content: postContent,
          visibility: 'PUBLIC',
          media: media || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to post to LinkedIn. Make sure your LinkedIn account is connected.');
      }

      setLoadingMessage('Publishing to LinkedIn...');
      setSuccess('🎉 Successfully published to your personal LinkedIn profile!');
      setLoadingMessage('');
      onRefresh?.();
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err) {
      setLoadingMessage('');
      setError(err instanceof Error ? err.message : 'Failed to publish post');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#161f30] rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Post Studio</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#0a66c2]">
              Personal Profile
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {loadingMessage && (
            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin flex-shrink-0" />
              <span>{loadingMessage}</span>
            </div>
          )}
          
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 flex-shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Quick AI Generator */}
          <div>
            <button
              type="button"
              onClick={() => setShowAIGeneration(!showAIGeneration)}
              className="flex items-center gap-1 text-xs font-semibold text-[#0a66c2] hover:underline"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {showAIGeneration ? 'Hide AI Writer' : 'Generate with AI'}
            </button>

            {showAIGeneration && (
              <div className="mt-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Enter topic or prompt..."
                  className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleGeneratePost}
                  disabled={generating || !topic.trim()}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[#0a66c2] text-white rounded-md hover:bg-[#004182] disabled:opacity-50 flex items-center gap-1"
                >
                  {generating ? 'Generating...' : 'Generate Content'}
                </button>
              </div>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
              Title / Topic
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Growth Framework for 2026"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
            />
          </div>

          {/* Content */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
              Content
            </label>
            <textarea
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder="Write or paste your LinkedIn post..."
              rows={8}
              className="w-full p-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0a66c2] resize-none leading-relaxed"
            />
            <div className="text-[11px] text-slate-400 mt-1 text-right">
              {postContent.length} characters
            </div>
          </div>

          {/* Media Attachment */}
          <div>
            <MediaUpload value={media} onChange={setMedia} />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={saving || !postContent.trim()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 disabled:opacity-50 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Draft'}</span>
            </button>

            {onSchedule && (
              <button
                type="button"
                onClick={handleSchedule}
                disabled={!postContent.trim()}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white text-xs font-bold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                style={{ backgroundColor: '#9333ea', color: '#ffffff' }}
              >
                <Calendar className="w-3.5 h-3.5" style={{ color: '#ffffff' }} />
                <span style={{ color: '#ffffff' }}>Schedule</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePostNow}
              disabled={posting || !postContent.trim()}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0a66c2] hover:bg-[#004182] text-white text-xs font-bold shadow-xs disabled:opacity-50 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{posting ? (loadingMessage || 'Publishing...') : 'Post to LinkedIn'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
