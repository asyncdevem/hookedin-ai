'use client';

import { useState, useRef } from 'react';
import { Image as ImageIcon, Video, FileText, X, Upload, Link as LinkIcon } from 'lucide-react';
import { buttonClass, inputClass, cx } from '@/components/ui/primitives';

interface MediaData {
  type: 'image' | 'video' | 'document' | 'article';
  url: string;
  title?: string;
  description?: string;
  thumbnail?: string;
}

interface MediaUploadProps {
  value: MediaData | null;
  onChange: (media: MediaData | null) => void;
  compact?: boolean;
}

const TYPE_META = {
  image: { label: 'Image', icon: ImageIcon },
  video: { label: 'Video', icon: Video },
  document: { label: 'Document', icon: FileText },
  article: { label: 'Link', icon: LinkIcon },
} as const;

function getMediaType(mimeType: string): MediaData['type'] | null {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('word')) return 'document';
  return null;
}

export default function MediaUpload({ value, onChange, compact = false }: MediaUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;

    const mediaType = getMediaType(file.type);
    if (!mediaType) {
      setError('That file type is not supported. Use an image, MP4 video, PDF or Word document.');
      return;
    }

    setUploading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('file', file);
      formData.append('mediaType', mediaType);

      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      onChange({ type: mediaType, url: data.url, title: file.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleAddLink = () => {
    let url: URL;
    try {
      url = new URL(linkUrl.trim());
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error();
    } catch {
      setError('Enter a full web address, starting with https://');
      return;
    }
    onChange({ type: 'article', url: url.toString(), title: linkTitle.trim() || undefined });
    setLinkUrl('');
    setLinkTitle('');
    setShowLinkInput(false);
    setError('');
  };

  if (value) {
    const meta = TYPE_META[value.type];
    const Icon = meta.icon;

    if (compact) {
      return (
        <div className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Icon className="w-3.5 h-3.5" aria-hidden />
          <span className="truncate max-w-[160px]">{value.title || meta.label}</span>
          <button type="button" onClick={() => onChange(null)} className="text-slate-400 hover:text-red-600" aria-label="Remove attachment">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    return (
      <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
        {value.type === 'image' && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value.url} alt={value.title || 'Attached image'} className="w-full max-h-56 object-contain bg-slate-50 dark:bg-slate-900" />
        )}
        <div className="flex items-center gap-3 px-3 py-2.5">
          <Icon className="w-4 h-4 text-slate-500 shrink-0" aria-hidden />
          <div className="flex-1 min-w-0">
            <div className="text-sm text-slate-900 dark:text-white truncate">{value.title || meta.label}</div>
            {value.type === 'article' && <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{value.url}</div>}
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
            aria-label="Remove attachment"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {!showLinkInput ? (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} className={buttonClass('secondary', 'sm')}>
            {uploading ? (
              <span className="w-3.5 h-3.5 border-2 border-[#0a66c2] border-t-transparent rounded-full animate-spin" aria-hidden />
            ) : (
              <Upload className="w-3.5 h-3.5" aria-hidden />
            )}
            {uploading ? 'Uploading…' : 'Attach file'}
          </button>
          <button type="button" onClick={() => setShowLinkInput(true)} className={buttonClass('secondary', 'sm')}>
            <LinkIcon className="w-3.5 h-3.5" aria-hidden />
            Add link
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">Images and PDFs up to 10 MB, video up to 100 MB</span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*,.pdf,.doc,.docx"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Attach file"
          />
        </div>
      ) : (
        <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-700 p-3">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://"
            aria-label="Link URL"
            className={inputClass}
            autoFocus
          />
          <input
            type="text"
            value={linkTitle}
            onChange={(e) => setLinkTitle(e.target.value)}
            placeholder="Title (optional)"
            aria-label="Link title"
            className={inputClass}
          />
          <div className="flex gap-2">
            <button type="button" onClick={handleAddLink} className={buttonClass('primary', 'sm')}>
              Add link
            </button>
            <button
              type="button"
              onClick={() => {
                setShowLinkInput(false);
                setLinkUrl('');
                setLinkTitle('');
                setError('');
              }}
              className={buttonClass('ghost', 'sm')}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className={cx('mt-2 text-xs text-red-700 dark:text-red-400')} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
