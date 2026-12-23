'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, FileText, Search, Trash2, Pencil, Copy } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { Modal, Notice, Field, Tabs, buttonClass, inputClass, textareaClass, cx } from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';

interface Media {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  fileUrl: string;
  mimeType: string;
  width?: number;
  height?: number;
  thumbnailUrl?: string;
  description?: string;
  altText?: string;
  tags: string[];
  createdAt: string;
}

type TypeFilter = 'all' | 'image' | 'document';

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MediaLibraryPage() {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [filterType, setFilterType] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selected, setSelected] = useState<Media | null>(null);
  const [editing, setEditing] = useState<{ description: string; altText: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const fetchMedia = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams();
      if (filterType !== 'all') params.set('type', filterType);
      const res = await fetch(`/api/media/library?${params}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setMedia(data.media || []);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [filterType, router]);

  useEffect(() => {
    fetchMedia();
  }, [fetchMedia]);

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    const token = localStorage.getItem('token');
    let done = 0;
    for (const file of files) {
      try {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/media/library', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: formData });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Could not upload ${file.name}`);
        setMedia((prev) => [data.media, ...prev]);
        done++;
      } catch (err) {
        toast(err instanceof Error ? err.message : `Could not upload ${file.name}`, 'error');
      }
    }
    if (done) toast(done === 1 ? 'File uploaded' : `${done} files uploaded`);
    setUploading(false);
  };

  const handleDelete = async (item: Media) => {
    const ok = await confirm({
      title: `Delete ${item.fileName}?`,
      description: 'Posts that already use this file keep their copy.',
      confirmLabel: 'Delete file',
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/media/library/${item.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!res.ok) throw new Error();
      setMedia((prev) => prev.filter((m) => m.id !== item.id));
      setSelected(null);
      toast('File deleted');
    } catch {
      toast('Could not delete the file', 'error');
    }
  };

  const handleSave = async () => {
    if (!selected || !editing) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/media/library/${selected.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: editing.description, altText: editing.altText, tags: selected.tags }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save');
      setMedia((prev) => prev.map((m) => (m.id === data.media.id ? data.media : m)));
      setSelected(data.media);
      setEditing(null);
      toast('Details saved');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const visible = media.filter(
    (m) =>
      !q ||
      m.fileName.toLowerCase().includes(q) ||
      (m.description ?? '').toLowerCase().includes(q) ||
      (m.altText ?? '').toLowerCase().includes(q)
  );

  return (
    <DashboardLayout>
      <div
        className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          uploadFiles(Array.from(e.dataTransfer.files));
        }}
      >
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Media</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Images and documents you can attach to posts. Drop files anywhere on this page.</p>
            </div>
            <button onClick={() => fileInput.current?.click()} disabled={uploading} className={buttonClass('primary')}>
              <Upload className="w-4 h-4" aria-hidden />
              {uploading ? 'Uploading…' : 'Upload'}
            </button>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx"
              onChange={(e) => {
                uploadFiles(Array.from(e.target.files ?? []));
                e.target.value = '';
              }}
              className="sr-only"
              aria-label="Upload files"
            />
          </div>

          <div className="flex flex-col md:flex-row md:items-center gap-3 mb-4">
            <Tabs
              label="Filter by type"
              value={filterType}
              onChange={setFilterType}
              options={[
                { value: 'all', label: 'All' },
                { value: 'image', label: 'Images' },
                { value: 'document', label: 'Documents' },
              ]}
            />
            <div className="relative md:ml-auto md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
              <input
                type="search"
                placeholder="Search by name or description"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search media"
                className={cx(inputClass, 'pl-9')}
              />
            </div>
          </div>

          {dragging && (
            <div className="mb-4 rounded-xl border-2 border-dashed border-[#0a66c2] bg-blue-50 dark:bg-blue-950/30 py-10 text-center text-sm font-medium text-[#0a66c2]">
              Drop to upload
            </div>
          )}

          {loadError ? (
            <Notice tone="error">
              Could not load your files.{' '}
              <button onClick={fetchMedia} className="font-medium underline underline-offset-2">
                Try again
              </button>
            </Notice>
          ) : loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3" aria-hidden>
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="aspect-square rounded-lg bg-white dark:bg-[#161f30] border border-slate-200 dark:border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] px-6 py-12 text-center flex flex-col items-center">
              <div className="mb-4 rounded-2xl bg-white p-2 border border-slate-100 dark:border-slate-700/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/illustrations/img_empty_media.jpg" alt="" className="w-44 h-32 object-contain mx-auto rounded-xl" />
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{q ? 'No files match' : 'No files yet'}</p>
              {!q && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Upload images or PDFs to reuse them across posts.</p>}
            </div>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {visible.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(item);
                      setEditing(null);
                    }}
                    className="group block w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] overflow-hidden hover:border-slate-300 dark:hover:border-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2]"
                  >
                    <div className="aspect-square bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                      {item.fileType === 'image' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.thumbnailUrl || item.fileUrl} alt={item.altText || ''} className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <FileText className="w-8 h-8 text-slate-400" aria-hidden />
                      )}
                    </div>
                    <div className="px-2.5 py-2">
                      <div className="text-xs font-medium text-slate-900 dark:text-white truncate">{item.fileName}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{formatFileSize(item.fileSize)}</div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {selected && (
        <Modal
          title={selected.fileName}
          description={[
            formatFileSize(selected.fileSize),
            selected.width && selected.height ? `${selected.width} × ${selected.height}` : null,
            new Date(selected.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
          ]
            .filter(Boolean)
            .join(' · ')}
          onClose={() => {
            setSelected(null);
            setEditing(null);
          }}
          busy={saving}
          size="lg"
          footer={
            editing ? (
              <>
                <button onClick={() => setEditing(null)} disabled={saving} className={buttonClass('secondary')}>
                  Cancel
                </button>
                <button onClick={handleSave} disabled={saving} className={buttonClass('primary')}>
                  {saving ? 'Saving…' : 'Save details'}
                </button>
              </>
            ) : (
              <>
                <button onClick={() => handleDelete(selected)} className={cx(buttonClass('ghost'), 'sm:mr-auto text-red-600 dark:text-red-400')}>
                  <Trash2 className="w-4 h-4" aria-hidden />
                  Delete
                </button>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(selected.fileUrl);
                      toast('Link copied');
                    } catch {
                      toast('Could not copy the link', 'error');
                    }
                  }}
                  className={buttonClass('secondary')}
                >
                  <Copy className="w-4 h-4" aria-hidden />
                  Copy link
                </button>
                <button
                  onClick={() => setEditing({ description: selected.description ?? '', altText: selected.altText ?? '' })}
                  className={buttonClass('primary')}
                >
                  <Pencil className="w-4 h-4" aria-hidden />
                  Edit details
                </button>
              </>
            )
          }
        >
          <div className="rounded-lg bg-slate-100 dark:bg-slate-900 flex items-center justify-center p-3">
            {selected.fileType === 'image' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={selected.fileUrl} alt={selected.altText || ''} className="max-w-full max-h-[50vh] object-contain" />
            ) : (
              <a href={selected.fileUrl} target="_blank" rel="noopener noreferrer" className="py-10 inline-flex flex-col items-center gap-2 text-sm text-[#0a66c2] hover:underline">
                <FileText className="w-8 h-8" aria-hidden />
                Open file
              </a>
            )}
          </div>

          {editing ? (
            <>
              <Field label="Alt text" htmlFor="media-alt" hint="Describes the image for people using screen readers.">
                <input
                  id="media-alt"
                  value={editing.altText}
                  onChange={(e) => setEditing({ ...editing, altText: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Description" htmlFor="media-desc" hint="Only you see this.">
                <textarea
                  id="media-desc"
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  rows={3}
                  className={textareaClass}
                />
              </Field>
            </>
          ) : (
            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Alt text</dt>
                <dd className={selected.altText ? 'text-slate-900 dark:text-white' : 'text-amber-700 dark:text-amber-400'}>
                  {selected.altText || 'Missing. Add it so the image is accessible.'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Description</dt>
                <dd className="text-slate-900 dark:text-white">{selected.description || '—'}</dd>
              </div>
            </dl>
          )}
        </Modal>
      )}
    </DashboardLayout>
  );
}
