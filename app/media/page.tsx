'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import { Upload, Image, FileText, Search, Filter, Trash2, Edit2, X, Check } from 'lucide-react';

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

export default function MediaLibraryPage() {
  const router = useRouter();
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'image' | 'document'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMedia, setSelectedMedia] = useState<Media | null>(null);
  const [editingMedia, setEditingMedia] = useState<Media | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    fetchMedia();
  }, [filterType, router]);

  const fetchMedia = async () => {
    const token = localStorage.getItem('token');
    try {
      const params = new URLSearchParams();
      if (filterType !== 'all') params.set('type', filterType);
      if (searchQuery) params.set('search', searchQuery);

      const res = await fetch(`/api/media/library?${params}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setMedia(data.media || []);
      }
    } catch (error) {
      console.error('Failed to fetch media:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    const token = localStorage.getItem('token');

    for (const file of Array.from(files)) {
      try {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/media/library', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: formData,
        });

        if (res.ok) {
          const data = await res.json();
          setMedia(prev => [data.media, ...prev]);
          showMessage('success', `${file.name} uploaded successfully`);
        } else {
          const error = await res.json();
          showMessage('error', error.error || 'Upload failed');
        }
      } catch (error) {
        showMessage('error', `Failed to upload ${file.name}`);
      }
    }

    setUploading(false);
    e.target.value = '';
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this media?')) return;

    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`/api/media/library/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        setMedia(prev => prev.filter(m => m.id !== id));
        showMessage('success', 'Media deleted successfully');
        setSelectedMedia(null);
      }
    } catch (error) {
      showMessage('error', 'Failed to delete media');
    }
  };

  const handleUpdate = async () => {
    if (!editingMedia) return;

    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`/api/media/library/${editingMedia.id}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description: editingMedia.description,
          altText: editingMedia.altText,
          tags: editingMedia.tags,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setMedia(prev => prev.map(m => m.id === data.media.id ? data.media : m));
        showMessage('success', 'Media updated successfully');
        setEditingMedia(null);
        if (selectedMedia?.id === data.media.id) {
          setSelectedMedia(data.media);
        }
      }
    } catch (error) {
      showMessage('error', 'Failed to update media');
    }
  };

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const filteredMedia = media.filter(m => {
    if (searchQuery) {
      return m.fileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
             m.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
             m.altText?.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-4 md:p-8">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
              Media Library
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Upload and manage your images and documents
            </p>
          </div>

          {/* Message Toast */}
          {message && (
            <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-lg shadow-lg ${
              message.type === 'success' ? 'bg-green-500' : 'bg-red-500'
            } text-white`}>
              {message.text}
            </div>
          )}

          {/* Toolbar */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 mb-6">
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
              {/* Search */}
              <div className="relative flex-1 max-w-md w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search media..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchMedia()}
                  className="w-full pl-10 pr-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              {/* Filter */}
              <div className="flex gap-2">
                <button
                  onClick={() => setFilterType('all')}
                  className={`px-4 py-2 rounded-lg font-medium transition ${
                    filterType === 'all'
                      ? 'bg-blue-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setFilterType('image')}
                  className={`px-4 py-2 rounded-lg font-medium transition flex items-center gap-2 ${
                    filterType === 'image'
                      ? 'bg-blue-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Image className="w-4 h-4" />
                  Images
                </button>
                <button
                  onClick={() => setFilterType('document')}
                  className={`px-4 py-2 rounded-lg font-medium transition flex items-center gap-2 ${
                    filterType === 'document'
                      ? 'bg-blue-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  Documents
                </button>
              </div>

              {/* Upload Button */}
              <label className="relative cursor-pointer">
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf,.doc,.docx"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="hidden"
                />
                <div className={`px-6 py-2 rounded-lg font-medium flex items-center gap-2 transition ${
                  uploading
                    ? 'bg-slate-300 dark:bg-slate-600 cursor-not-allowed'
                    : 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white'
                }`}>
                  <Upload className="w-5 h-5" />
                  {uploading ? 'Uploading...' : 'Upload'}
                </div>
              </label>
            </div>
          </div>

          {/* Media Grid */}
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-slate-600 dark:text-slate-400 mt-4">Loading media...</p>
            </div>
          ) : filteredMedia.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              <Upload className="w-16 h-16 text-slate-400 mx-auto mb-4" />
              <p className="text-slate-600 dark:text-slate-400 text-lg mb-2">No media found</p>
              <p className="text-slate-500 dark:text-slate-500 text-sm">
                Upload your first image or document to get started
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {filteredMedia.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setSelectedMedia(item)}
                  className="group relative aspect-square bg-white dark:bg-slate-800 rounded-lg border-2 border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 transition cursor-pointer overflow-hidden"
                >
                  {item.fileType === 'image' ? (
                    <img
                      src={item.fileUrl}
                      alt={item.altText || item.fileName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4">
                      <FileText className="w-12 h-12 text-slate-400 mb-2" />
                      <p className="text-xs text-center text-slate-600 dark:text-slate-400 line-clamp-2">
                        {item.fileName}
                      </p>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                    <p className="text-white text-sm px-2 text-center line-clamp-2">
                      {item.fileName}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Media Detail Modal */}
      {selectedMedia && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Media Details
              </h2>
              <button
                onClick={() => setSelectedMedia(null)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              {/* Preview */}
              <div className="bg-slate-100 dark:bg-slate-900 rounded-lg p-4 flex items-center justify-center">
                {selectedMedia.fileType === 'image' ? (
                  <img
                    src={selectedMedia.fileUrl}
                    alt={selectedMedia.altText || selectedMedia.fileName}
                    className="max-w-full max-h-96 object-contain"
                  />
                ) : (
                  <div className="text-center py-12">
                    <FileText className="w-16 h-16 text-slate-400 mx-auto mb-4" />
                    <p className="text-slate-600 dark:text-slate-400">{selectedMedia.fileName}</p>
                    <a
                      href={selectedMedia.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-500 hover:text-blue-600 text-sm mt-2 inline-block"
                    >
                      Download File
                    </a>
                  </div>
                )}
              </div>

              {/* Info */}
              {editingMedia?.id === selectedMedia.id ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Description
                    </label>
                    <textarea
                      value={editingMedia.description || ''}
                      onChange={(e) => setEditingMedia({ ...editingMedia, description: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Alt Text
                    </label>
                    <input
                      type="text"
                      value={editingMedia.altText || ''}
                      onChange={(e) => setEditingMedia({ ...editingMedia, altText: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleUpdate}
                      className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition flex items-center gap-2"
                    >
                      <Check className="w-4 h-4" />
                      Save
                    </button>
                    <button
                      onClick={() => setEditingMedia(null)}
                      className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600 transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium text-slate-500 dark:text-slate-400">File Name</label>
                    <p className="text-slate-900 dark:text-white">{selectedMedia.fileName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-500 dark:text-slate-400">File Size</label>
                    <p className="text-slate-900 dark:text-white">{formatFileSize(selectedMedia.fileSize)}</p>
                  </div>
                  {selectedMedia.width && selectedMedia.height && (
                    <div>
                      <label className="text-sm font-medium text-slate-500 dark:text-slate-400">Dimensions</label>
                      <p className="text-slate-900 dark:text-white">{selectedMedia.width} × {selectedMedia.height}</p>
                    </div>
                  )}
                  {selectedMedia.description && (
                    <div>
                      <label className="text-sm font-medium text-slate-500 dark:text-slate-400">Description</label>
                      <p className="text-slate-900 dark:text-white">{selectedMedia.description}</p>
                    </div>
                  )}
                  {selectedMedia.altText && (
                    <div>
                      <label className="text-sm font-medium text-slate-500 dark:text-slate-400">Alt Text</label>
                      <p className="text-slate-900 dark:text-white">{selectedMedia.altText}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex gap-2 p-6 border-t border-slate-200 dark:border-slate-700">
              {!editingMedia && (
                <>
                  <button
                    onClick={() => setEditingMedia(selectedMedia)}
                    className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition flex items-center gap-2"
                  >
                    <Edit2 className="w-4 h-4" />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(selectedMedia.id)}
                    className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(selectedMedia.fileUrl);
                      showMessage('success', 'URL copied to clipboard');
                    }}
                    className="ml-auto px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600 transition"
                  >
                    Copy URL
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
