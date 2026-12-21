'use client';

import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Check, Trash2, ImageOff } from 'lucide-react';
import { Modal, Notice, buttonClass, cx } from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';

interface Asset {
  id: string;
  imageUrl: string;
  templateType: string;
  fileSize: number;
  width: number;
  height: number;
  attached: boolean;
  status: string;
  createdAt: string;
}

interface OGAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId: string;
  postContent: string;
  postType: 'draft' | 'scheduled';
  onAssetAttached?: () => void;
}

export default function OGAssetModal({ isOpen, onClose, postId, postContent, postType, onAssetAttached }: OGAssetModalProps) {
  const { toast, confirm } = useFeedback();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState<'regenerate' | 'attach' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const authHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` });

  const generateAsset = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/og-assets/create', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          postId: postType === 'draft' ? postId : null,
          scheduledPostId: postType === 'scheduled' ? postId : null,
          content: postContent,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not create the image');
      setAsset(data.asset);
      setImageFailed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the image');
    } finally {
      setLoading(false);
    }
  }, [postId, postType, postContent]);

  useEffect(() => {
    if (!isOpen || !postId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/og-assets/${postId}?type=${postType}`, { headers: authHeaders() });
        const data = res.ok ? await res.json() : null;
        if (cancelled) return;
        if (data?.assets?.length) {
          setAsset(data.assets[0]);
          setImageFailed(false);
          setLoading(false);
          return;
        }
      } catch {
        // Fall through to creating one
      }
      if (!cancelled) await generateAsset();
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, postId, postType, generateAsset]);

  if (!isOpen) return null;

  const handleRegenerate = async () => {
    if (!asset) return;
    setWorking('regenerate');
    setError(null);
    try {
      const res = await fetch('/api/og-assets/regenerate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ assetId: asset.id, content: postContent }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not create a new version');
      setAsset(data.asset);
      setImageFailed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create a new version');
    } finally {
      setWorking(null);
    }
  };

  const handleAttach = async () => {
    if (!asset) return;
    setWorking('attach');
    setError(null);
    try {
      const res = await fetch('/api/og-assets/attach', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          assetId: asset.id,
          postId: postType === 'draft' ? postId : null,
          scheduledPostId: postType === 'scheduled' ? postId : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not attach the image');
      toast('Image attached to the post');
      onAssetAttached?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not attach the image');
    } finally {
      setWorking(null);
    }
  };

  const handleDelete = async () => {
    if (!asset) return;
    const ok = await confirm({ title: 'Delete this image?', description: 'You can create a new one at any time.', confirmLabel: 'Delete image' });
    if (!ok) return;
    setWorking('delete');
    setError(null);
    try {
      const res = await fetch(`/api/og-assets/delete/${asset.id}`, { method: 'DELETE', headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not delete the image');
      setAsset(null);
      toast('Image deleted');
      onAssetAttached?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the image');
    } finally {
      setWorking(null);
    }
  };

  return (
    <Modal
      title="Post image"
      description="A square image made from your post text, sized for the LinkedIn feed."
      onClose={onClose}
      busy={working !== null}
      size="lg"
      footer={
        asset ? (
          <>
            <button type="button" onClick={handleDelete} disabled={working !== null} className={cx(buttonClass('ghost'), 'sm:mr-auto text-red-600 dark:text-red-400')}>
              <Trash2 className="w-4 h-4" aria-hidden />
              {working === 'delete' ? 'Deleting…' : 'Delete'}
            </button>
            <button type="button" onClick={handleRegenerate} disabled={working !== null} className={buttonClass('secondary')}>
              <RefreshCw className={cx('w-4 h-4', working === 'regenerate' && 'animate-spin')} aria-hidden />
              {working === 'regenerate' ? 'Creating…' : 'New version'}
            </button>
            <button type="button" onClick={handleAttach} disabled={working !== null || asset.attached || imageFailed} className={buttonClass('primary')}>
              <Check className="w-4 h-4" aria-hidden />
              {asset.attached ? 'Attached' : working === 'attach' ? 'Attaching…' : 'Attach to post'}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onClose} className={buttonClass('secondary')}>
              Close
            </button>
            {!loading && (
              <button type="button" onClick={generateAsset} className={buttonClass('primary')}>
                Try again
              </button>
            )}
          </>
        )
      }
    >
      {error && <Notice tone="error">{error}</Notice>}

      {loading && !asset ? (
        <div className="aspect-square max-h-[60vh] mx-auto w-full max-w-[60vh] rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse flex items-center justify-center" role="status">
          <span className="text-sm text-slate-500 dark:text-slate-400">Creating your image…</span>
        </div>
      ) : asset ? (
        <>
          <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
            {imageFailed ? (
              <div className="aspect-[2/1] flex flex-col items-center justify-center gap-2 p-6 text-center">
                <ImageOff className="w-6 h-6 text-slate-400" aria-hidden />
                <p className="text-sm font-medium text-slate-900 dark:text-white">This image could not be loaded</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">Create a new version to replace it.</p>
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={asset.imageUrl}
                alt="Generated post image"
                className={cx('w-full h-auto max-h-[60vh] object-contain', working === 'regenerate' && 'opacity-50')}
                onError={() => setImageFailed(true)}
              />
            )}
            {asset.attached && (
              <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-emerald-700 text-xs font-medium shadow-sm">
                <Check className="w-3.5 h-3.5" aria-hidden />
                Attached
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {asset.templateType.replace(/_/g, ' ')} · {asset.width} × {asset.height} · {(asset.fileSize / 1024).toFixed(0)} KB
          </p>
        </>
      ) : null}
    </Modal>
  );
}
