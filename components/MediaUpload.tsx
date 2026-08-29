'use client';

import { useState, useRef } from 'react';
import { Image, Video, FileText, X, Upload, Link, Trash2 } from 'lucide-react';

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

export default function MediaUpload({ value, onChange, compact = false }: MediaUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const mediaType = getMediaType(file.type);
    if (!mediaType) {
      setError('Unsupported file type');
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
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Upload failed');
      }

      const data = await res.json();
      console.log('[MediaUpload] Upload response:', data);
      
      onChange({
        type: mediaType as MediaData['type'],
        url: data.url, // ✅ Fixed: Direct property access
        title: file.name,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddLink = () => {
    if (!linkUrl.trim()) {
      setError('Please enter a URL');
      return;
    }

    onChange({
      type: 'article',
      url: linkUrl,
      title: linkTitle || undefined,
    });

    setLinkUrl('');
    setLinkTitle('');
    setShowLinkInput(false);
    setError('');
  };

  const handleRemove = () => {
    onChange(null);
    setError('');
  };

  const getMediaType = (mimeType: string): string | null => {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('word')) return 'document';
    return null;
  };

  const getMediaIcon = () => {
    if (!value) return null;
    switch (value.type) {
      case 'image':
        return <Image size={16} className="text-blue-500" />;
      case 'video':
        return <Video size={16} className="text-purple-500" />;
      case 'document':
        return <FileText size={16} className="text-orange-500" />;
      case 'article':
        return <Link size={16} className="text-green-500" />;
    }
  };

  const getMediaLabel = () => {
    if (!value) return null;
    switch (value.type) {
      case 'image': return 'Image';
      case 'video': return 'Video';
      case 'document': return 'Document';
      case 'article': return 'Article Link';
    }
  };

  if (compact && value) {
    return (
      <div className="flex items-center gap-2 text-xs">
        {getMediaIcon()}
        <span className="text-[#74739E] dark:text-[#9493b8]">{getMediaLabel()}</span>
        {value.title && <span className="text-[#2B2B6F] dark:text-white truncate max-w-[120px]">{value.title}</span>}
        <button
          onClick={handleRemove}
          className="text-red-400 hover:text-red-600"
          title="Remove media"
        >
          <X size={12} />
        </button>
      </div>
    );
  }

  if (value) {
    return (
      <div className="border border-[#74739E]/20 rounded-lg p-3 bg-[#F8F9FA] dark:bg-[#1a1a2e]">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            {getMediaIcon()}
            <span className="text-sm font-medium text-[#2B2B6F] dark:text-white">
              {getMediaLabel()}
            </span>
          </div>
          <button
            onClick={handleRemove}
            className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-all"
            title="Remove media"
          >
            <Trash2 size={16} />
          </button>
        </div>

        {value.type === 'image' && value.url.startsWith('data:') && (
          <div className="relative rounded-lg overflow-hidden bg-black/5 dark:bg-black/20">
            <img
              src={value.url}
              alt={value.title || 'Uploaded image'}
              className="w-full max-h-48 object-contain rounded"
            />
          </div>
        )}

        {value.type === 'image' && !value.url.startsWith('data:') && (
          <div className="flex items-center gap-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded text-xs">
            <Image size={14} className="text-blue-500" />
            <span className="text-blue-700 dark:text-blue-300 truncate">{value.url}</span>
          </div>
        )}

        {value.type === 'video' && (
          <div className="flex items-center gap-2 p-2 bg-purple-50 dark:bg-purple-900/20 rounded text-xs">
            <Video size={14} className="text-purple-500" />
            <span className="text-purple-700 dark:text-purple-300 truncate">{value.title || 'Video'}</span>
          </div>
        )}

        {value.type === 'document' && (
          <div className="flex items-center gap-2 p-2 bg-orange-50 dark:bg-orange-900/20 rounded text-xs">
            <FileText size={14} className="text-orange-500" />
            <span className="text-orange-700 dark:text-orange-300 truncate">{value.title || 'Document'}</span>
          </div>
        )}

        {value.type === 'article' && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 p-2 bg-green-50 dark:bg-green-900/20 rounded text-xs">
              <Link size={14} className="text-green-500" />
              <span className="text-green-700 dark:text-green-300 truncate">{value.title || value.url}</span>
            </div>
            {value.description && (
              <p className="text-xs text-[#74739E] dark:text-[#9493b8]">{value.description}</p>
            )}
          </div>
        )}

        {value.title && (
          <input
            type="text"
            value={value.title}
            onChange={(e) => onChange({ ...value, title: e.target.value })}
            placeholder="Title (optional)"
            className="mt-2 w-full px-3 py-1.5 text-xs border border-[#74739E]/20 rounded bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#22AEAF]"
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {!showLinkInput ? (
        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 px-4 py-2.5 border-2 border-dashed border-[#74739E]/30 rounded-lg text-sm text-[#74739E] dark:text-[#9493b8] hover:border-[#22AEAF] hover:text-[#22AEAF] transition-all disabled:opacity-50"
          >
            {uploading ? (
              <>
                <div className="loader" style={{ width: '16px', height: '16px', borderWidth: '2px' }} />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <Upload size={16} />
                <span>Upload File</span>
              </>
            )}
          </button>
          <span className="text-sm text-[#74739E] dark:text-[#9493b8]">or</span>
          <button
            onClick={() => setShowLinkInput(true)}
            className="flex items-center gap-2 px-4 py-2.5 border-2 border-dashed border-[#74739E]/30 rounded-lg text-sm text-[#74739E] dark:text-[#9493b8] hover:border-[#22AEAF] hover:text-[#22AEAF] transition-all"
          >
            <Link size={16} />
            <span>Add Link</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*,.pdf,.doc,.docx"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      ) : (
        <div className="space-y-2 p-3 border border-[#74739E]/20 rounded-lg bg-[#F8F9FA] dark:bg-[#1a1a2e]">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="Article or website URL"
            className="w-full px-3 py-2 text-sm border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
          />
          <input
            type="text"
            value={linkTitle}
            onChange={(e) => setLinkTitle(e.target.value)}
            placeholder="Title (optional)"
            className="w-full px-3 py-2 text-sm border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
          />
          <div className="flex gap-2">
            <button
              onClick={handleAddLink}
              className="px-4 py-2 bg-[#22AEAF] text-white text-sm rounded-lg hover:bg-[#1d9899] transition-all"
            >
              Add
            </button>
            <button
              onClick={() => {
                setShowLinkInput(false);
                setLinkUrl('');
                setLinkTitle('');
                setError('');
              }}
              className="px-4 py-2 border border-[#74739E]/30 text-sm rounded-lg text-[#74739E] dark:text-[#9493b8] hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-[#74739E] dark:text-[#9493b8]">
        Supported: JPEG, PNG, GIF, MP4, PDF, DOC. Max 10MB for images/docs, 100MB for video.
      </p>

      {error && (
        <div className="p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}
    </div>
  );
}
