'use client';

import { useState, useEffect } from 'react';
import { X, Sparkles, RefreshCw, Check, Trash2 } from 'lucide-react';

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

export default function OGAssetModal({
  isOpen,
  onClose,
  postId,
  postContent,
  postType,
  onAssetAttached,
}: OGAssetModalProps) {
  const [asset, setAsset] = useState<Asset | null>(null);
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && postId) {
      fetchAssets();
    }
  }, [isOpen, postId]);

  const fetchAssets = async () => {
    setLoading(true);
    setError(null);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch(`/api/og-assets/${postId}?type=${postType}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        throw new Error('Failed to fetch assets');
      }

      const data = await res.json();
      
      // Get the most recent asset
      if (data.assets && data.assets.length > 0) {
        setAsset(data.assets[0]);
      } else {
        // No asset exists, generate one
        await generateAsset();
      }
    } catch (err) {
      console.error('Error fetching assets:', err);
      // If no assets exist, generate one
      await generateAsset();
    } finally {
      setLoading(false);
    }
  };

  const generateAsset = async () => {
    setLoading(true);
    setError(null);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/og-assets/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          postId: postType === 'draft' ? postId : null,
          scheduledPostId: postType === 'scheduled' ? postId : null,
          content: postContent,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to generate asset');
      }

      const data = await res.json();
      setAsset(data.asset);
    } catch (err: any) {
      setError(err.message || 'Failed to generate asset');
      console.error('Error generating asset:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!asset) return;

    setRegenerating(true);
    setError(null);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/og-assets/regenerate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          assetId: asset.id,
          content: postContent,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to regenerate asset');
      }

      const data = await res.json();
      setAsset(data.asset);
    } catch (err: any) {
      setError(err.message || 'Failed to regenerate asset');
      console.error('Error regenerating asset:', err);
    } finally {
      setRegenerating(false);
    }
  };

  const handleAttach = async () => {
    if (!asset) return;

    setAttaching(true);
    setError(null);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/og-assets/attach', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          assetId: asset.id,
          postId: postType === 'draft' ? postId : null,
          scheduledPostId: postType === 'scheduled' ? postId : null,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to attach asset');
      }

      setAsset({ ...asset, attached: true });
      
      // Notify parent component
      if (onAssetAttached) {
        onAssetAttached();
      }

      // Close modal after brief delay
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: any) {
      setError(err.message || 'Failed to attach asset');
      console.error('Error attaching asset:', err);
    } finally {
      setAttaching(false);
    }
  };

  const handleDelete = async () => {
    if (!asset) return;

    if (!confirm('Are you sure you want to delete this asset?')) {
      return;
    }

    setDeleting(true);
    setError(null);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch(`/api/og-assets/delete/${asset.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to delete asset');
      }

      setAsset(null);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to delete asset');
      console.error('Error deleting asset:', err);
    } finally {
      setDeleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#161f30] rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Visual Asset Generator
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                AI-powered LinkedIn graphics
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {error && (
            <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
              <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                {error}
              </p>
            </div>
          )}

          {loading && !asset && (
            <div className="flex flex-col items-center justify-center py-16 space-y-4">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200 dark:border-slate-800 border-t-[#0a66c2]" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                Generating your visual asset...
              </p>
              <p className="text-xs text-slate-400">
                AI is analyzing your content and creating a design
              </p>
            </div>
          )}

          {asset && (
            <>
              {/* Asset Preview */}
              <div className="relative rounded-xl overflow-hidden border-2 border-slate-200 dark:border-slate-800 shadow-lg">
                <img
                  src={asset.imageUrl}
                  alt="Generated asset"
                  className="w-full h-auto"
                  style={{ maxHeight: '600px', objectFit: 'contain' }}
                  onError={(e) => {
                    // Image failed to load - show helpful message
                    const img = e.target as HTMLImageElement;
                    img.style.display = 'none';
                    const parent = img.parentElement;
                    if (parent && !parent.querySelector('.error-placeholder')) {
                      const placeholder = document.createElement('div');
                      placeholder.className = 'error-placeholder flex flex-col items-center justify-center h-96 bg-slate-100 dark:bg-slate-900 text-center p-8';
                      placeholder.innerHTML = `
                        <svg class="w-16 h-16 text-slate-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <p class="text-sm font-bold text-slate-900 dark:text-white mb-2">Image Not Accessible</p>
                        <p class="text-xs text-slate-600 dark:text-slate-400 mb-4">This image was generated before the public access fix.<br/>Click "Regenerate" below to create a new accessible version.</p>
                      `;
                      parent.appendChild(placeholder);
                    }
                  }}
                />
                {asset.attached && (
                  <div className="absolute top-4 right-4 px-3 py-1.5 rounded-full bg-emerald-500 text-white text-xs font-bold shadow-lg flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>Attached</span>
                  </div>
                )}
              </div>

              {/* Asset Info */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Template
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white capitalize mt-0.5">
                    {asset.templateType.replace(/_/g, ' ')}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Dimensions
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {asset.width} × {asset.height}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    File Size
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {(asset.fileSize / 1024).toFixed(1)} KB
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Status
                  </p>
                  <p className="text-sm font-semibold text-emerald-600 capitalize mt-0.5">
                    {asset.status}
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  onClick={handleRegenerate}
                  disabled={regenerating}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-bold transition-colors disabled:opacity-50"
                >
                  {regenerating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-400 border-t-transparent" />
                      <span>Regenerating...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      <span>Regenerate</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-rose-300 dark:border-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-sm font-bold transition-colors disabled:opacity-50"
                >
                  {deleting ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-rose-400 border-t-transparent" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleAttach}
                  disabled={attaching || asset.attached}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white text-sm font-bold shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {attaching ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                      <span>Attaching...</span>
                    </>
                  ) : asset.attached ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Already Attached</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Attach to Post</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
