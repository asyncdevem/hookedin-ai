'use client';

import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, Building2, User, Image as ImageIcon, Loader2, Upload, Link as LinkIcon, Sparkles, FileText } from 'lucide-react';

interface Organization {
  id: string;
  organizationId: string;
  name: string;
  logoUrl?: string | null;
}

interface ScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  linkedInAccountId?: string | null;
  onSuccess?: () => void;
  initialDate?: Date;
  initialContent?: string;
  editingPostId?: string;
}

type CreationMode = 'write' | 'ai';

export default function ScheduleModal({
  isOpen,
  onClose,
  linkedInAccountId = null,
  onSuccess,
  initialDate,
  initialContent = '',
  editingPostId,
}: ScheduleModalProps) {
  const [mode, setMode] = useState<CreationMode>('write');
  const [title, setTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [loading, setLoading] = useState(false);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [error, setError] = useState('');
  const [loadingMessage, setLoadingMessage] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string>('');
  const [linkUrl, setLinkUrl] = useState('');

  // AI Generation parameters
  const [aiTopic, setAiTopic] = useState('');
  const [aiPostType, setAiPostType] = useState('educational');
  const [aiTone, setAiTone] = useState('professional');
  const [aiLength, setAiLength] = useState('medium');

  // Update content when initialContent changes
  useEffect(() => {
    if (initialContent) {
      setPostContent(initialContent);
      setMode('write'); // If content is provided, start in write mode
    }
  }, [initialContent]);

  // Fetch organizations when modal opens
  useEffect(() => {
    if (isOpen) {
      // Set initial date and time
      let date: Date;
      
      if (editingPostId && initialDate) {
        // Editing existing post - use the exact time provided
        date = initialDate;
      } else {
        // New post - default to 30 minutes from now
        date = initialDate || new Date();
        date.setMinutes(date.getMinutes() + 30);
      }
      
      const dateStr = date.toISOString().split('T')[0];
      const timeStr = date.toTimeString().slice(0, 5);
      
      setScheduledDate(dateStr);
      setScheduledTime(timeStr);
    }
  }, [isOpen, initialDate, editingPostId]);

  const fetchOrganizations = async () => {
    // Removed - personal posting only
  };

  const handleGenerateAI = async () => {
    if (!aiTopic.trim()) {
      setError('Please enter a topic for AI generation');
      return;
    }

    setGeneratingAI(true);
    setError('');
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          topic: aiTopic, 
          postType: aiPostType, 
          tone: aiTone, 
          length: aiLength 
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 403) {
          setError('You need a paid plan to use AI generation. Please upgrade.');
        } else if (res.status === 400 && data.error?.includes('API key')) {
          setError('Gemini API key not configured. Please add it in Settings.');
        } else {
          setError(data.error || 'AI generation failed. Please try again.');
        }
        return;
      }

      setPostContent(data.formattedContent);
      setTitle(aiTopic);
      setMode('write'); // Switch to write mode to show generated content
      setError(''); // Clear any previous errors
    } catch (err: any) {
      console.error('AI Generation error:', err);
      setError(err.message || 'Network error. Please check your connection.');
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (10MB for images/docs, 100MB for video)
    const isVideo = file.type.startsWith('video/');
    const maxSize = isVideo ? 100 * 1024 * 1024 : 10 * 1024 * 1024;
    
    if (file.size > maxSize) {
      setError(`File too large. Max ${isVideo ? '100MB' : '10MB'} for ${isVideo ? 'videos' : 'images/docs'}`);
      return;
    }

    setMediaFile(file);
    
    // Create preview for images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setMediaPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setMediaPreview(''); // No preview for non-images
    }
  };

  const removeMedia = () => {
    setMediaFile(null);
    setMediaPreview('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (!postContent.trim()) {
      setError('Post content is required');
      return;
    }

    if (!scheduledDate || !scheduledTime) {
      setError('Please select date and time');
      return;
    }

    // Combine date and time
    const scheduledFor = new Date(`${scheduledDate}T${scheduledTime}`);
    
    // Check if date is in the future
    if (scheduledFor <= new Date()) {
      setError('Scheduled time must be in the future');
      return;
    }

    try {
      setLoading(true);
      setLoadingMessage('Preparing to schedule your post...');
      const token = localStorage.getItem('token');

      // Upload media file if present
      let mediaUrl = '';
      let uploadedMediaType = '';

      if (mediaFile) {
        setLoadingMessage('Uploading your image...');
        setError('');
        
        const formData = new FormData();
        formData.append('file', mediaFile);

        console.log('[ScheduleModal] Uploading file:', {
          name: mediaFile.name,
          type: mediaFile.type,
          size: mediaFile.size,
        });

        const uploadResponse = await fetch('/api/media/upload', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
          },
          body: formData,
        });

        console.log('[ScheduleModal] Upload response status:', uploadResponse.status);
        console.log('[ScheduleModal] Upload response headers:', Object.fromEntries(uploadResponse.headers.entries()));

        if (!uploadResponse.ok) {
          let uploadError;
          try {
            uploadError = await uploadResponse.json();
          } catch (e) {
            console.error('[ScheduleModal] Failed to parse error response:', e);
            setError('Failed to upload media (invalid response)');
            setLoading(false);
            return;
          }
          console.error('[ScheduleModal] Upload failed:', uploadError);
          setError(uploadError.error || 'Failed to upload media');
          setLoading(false);
          return;
        }

        let uploadData;
        try {
          uploadData = await uploadResponse.json();
          console.log('[ScheduleModal] Upload successful:', uploadData);
        } catch (e) {
          console.error('[ScheduleModal] Failed to parse success response:', e);
          console.error('[ScheduleModal] Response was not JSON. Raw response:', await uploadResponse.text());
          setError('Upload succeeded but response was invalid. Please try again.');
          setLoading(false);
          return;
        }
        
        if (!uploadData || !uploadData.url) {
          console.error('[ScheduleModal] Upload response missing URL:', uploadData);
          setError('Upload succeeded but no URL returned. Please try again.');
          setLoading(false);
          return;
        }

        mediaUrl = uploadData.url;
        uploadedMediaType = uploadData.type;
        setLoadingMessage('Image uploaded successfully!');
        setTimeout(() => setLoadingMessage('Scheduling your post...'), 500);
        
        console.log('[ScheduleModal] Media uploaded successfully:', {
          url: mediaUrl,
          type: uploadedMediaType,
        });
      } else {
        setLoadingMessage('Scheduling your post...');
      }

      // If editing, use PATCH endpoint, otherwise use POST
      const url = editingPostId 
        ? `/api/schedule/${editingPostId}`
        : '/api/schedule/create';
      
      const method = editingPostId ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          postContent,
          scheduledFor: scheduledFor.toISOString(),
          linkedInAccountId: linkedInAccountId,
          // Media fields
          hasMedia: !!mediaFile,
          mediaType: uploadedMediaType || mediaFile?.type,
          mediaUrl: mediaUrl,
          mediaTitle: mediaFile?.name,
          mediaDescription: '', // Can be enhanced with a description field
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.upgradeRequired) {
          setError('Scheduling is not available on your plan. Please upgrade to access this feature.');
        } else {
          setError(data.error || `Failed to ${editingPostId ? 'update' : 'schedule'} post`);
        }
        setLoading(false); // ✅ Fix: Reset loading state
        return;
      }

      // Success!
      if (onSuccess) {
        onSuccess();
      }
      handleClose();
    } catch (error: any) {
      setError(error.message || `Failed to ${editingPostId ? 'update' : 'schedule'} post`);
    } finally {
      setLoading(false);
      setLoadingMessage('');
    }
  };

  const handleClose = () => {
    setMode('write');
    setTitle('');
    setPostContent('');
    setScheduledDate('');
    setScheduledTime('');
    setError('');
    setMediaFile(null);
    setMediaPreview('');
    setLinkUrl('');
    setAiTopic('');
    onClose();
  };

  if (!isOpen) return null;

  // Get minimum date (today)
  const minDate = new Date().toISOString().split('T')[0];

  const POST_TYPES = [
    { id: 'educational', label: 'Educational' },
    { id: 'story', label: 'Story' },
    { id: 'opinion', label: 'Opinion' },
    { id: 'hook-based', label: 'Viral Hook' },
  ];

  const TONES = [
    { id: 'professional', label: 'Professional' },
    { id: 'conversational', label: 'Conversational' },
    { id: 'bold', label: 'Bold' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#1a1838] rounded-2xl shadow-2xl max-w-3xl w-full max-h-[95vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white dark:bg-[#1a1838] z-10">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              {editingPostId ? 'Edit Scheduled Post' : 'Post Studio'}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Personal Profile
            </p>
          </div>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Mode Selector */}
          <div className="flex items-center gap-3 pb-4 border-b border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setMode('ai')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                mode === 'ai'
                  ? 'bg-[#0077b5] text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              <Sparkles size={16} />
              Generate with AI
            </button>
            <button
              type="button"
              onClick={() => setMode('write')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                mode === 'write'
                  ? 'bg-[#0077b5] text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              <FileText size={16} />
              Write Yourself
            </button>
          </div>

          {/* AI Generation Mode */}
          {mode === 'ai' && (
            <div className="space-y-4 p-4 bg-blue-50 dark:bg-blue-950/20 rounded-xl border border-blue-200 dark:border-blue-800">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Topic / Idea
                </label>
                <input
                  type="text"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="e.g., Growth Framework for 2026"
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#111827] text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#0077b5] focus:border-transparent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                    Post Style
                  </label>
                  <select
                    value={aiPostType}
                    onChange={(e) => setAiPostType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#111827] text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-[#0077b5]"
                  >
                    {POST_TYPES.map(type => (
                      <option key={type.id} value={type.id}>{type.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                    Tone
                  </label>
                  <select
                    value={aiTone}
                    onChange={(e) => setAiTone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#111827] text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-[#0077b5]"
                  >
                    {TONES.map(tone => (
                      <option key={tone.id} value={tone.id}>{tone.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateAI}
                disabled={generatingAI || !aiTopic.trim()}
                className="w-full px-4 py-2.5 bg-[#0077b5] hover:bg-[#006399] text-white rounded-lg font-medium text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {generatingAI ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    Generate Post
                  </>
                )}
              </button>
            </div>
          )}

          {/* Title/Topic */}
          {mode === 'write' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                TITLE / TOPIC
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Growth Framework for 2026"
                className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#111827] text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#0077b5] focus:border-transparent"
              />
            </div>
          )}

          {/* Content */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              CONTENT
            </label>
            <textarea
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder="Write or paste your LinkedIn post..."
              rows={10}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#111827] text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0077b5] focus:border-transparent resize-none"
              required
            />
            <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              {postContent.length} characters
            </div>
          </div>

          {/* Media & Link Buttons */}
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 px-4 py-2 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-[#0077b5] hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-colors cursor-pointer">
              <Upload size={16} className="text-gray-600 dark:text-gray-400" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Upload File</span>
              <input
                type="file"
                onChange={handleFileUpload}
                accept="image/*,.pdf,.doc,.docx,video/*"
                className="hidden"
              />
            </label>

            <div className="text-xs text-gray-400 flex-1">
              or
            </div>

            <button
              type="button"
              onClick={() => {
                const url = prompt('Enter link URL:');
                if (url) setLinkUrl(url);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-[#0077b5] hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-colors"
            >
              <LinkIcon size={16} className="text-gray-600 dark:text-gray-400" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Add Link</span>
            </button>
          </div>

          {/* Media Preview */}
          {mediaFile && (
            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-3">
                {mediaPreview ? (
                  <img src={mediaPreview} alt="Preview" className="w-16 h-16 rounded object-cover" />
                ) : (
                  <div className="w-16 h-16 bg-gray-200 dark:bg-gray-700 rounded flex items-center justify-center">
                    <FileText size={24} className="text-gray-400" />
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{mediaFile.name}</p>
                  <p className="text-xs text-gray-500">{(mediaFile.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
              <button
                type="button"
                onClick={removeMedia}
                className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
              >
                <X size={16} className="text-gray-500" />
              </button>
            </div>
          )}

          {/* Link Preview */}
          {linkUrl && (
            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LinkIcon size={16} className="text-[#0077b5]" />
                <span className="text-sm text-gray-700 dark:text-gray-300 truncate">{linkUrl}</span>
              </div>
              <button
                type="button"
                onClick={() => setLinkUrl('')}
                className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
              >
                <X size={16} className="text-gray-500" />
              </button>
            </div>
          )}

          <div className="text-xs text-gray-500 dark:text-gray-400 border-t border-gray-200 dark:border-gray-700 pt-3">
            Supported: JPEG, PNG, GIF, MP4, PDF, DOC. Max 10MB for images/docs, 100MB for video.
          </div>

          {/* Schedule Date/Time */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-5 space-y-4">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Calendar size={16} className="text-[#0077b5]" />
              Schedule Post
            </h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">
                  Date *
                </label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  min={minDate}
                  className="w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#111827] text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#0077b5]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">
                  Time *
                </label>
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#111827] text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#0077b5]"
                  required
                />
              </div>
            </div>
          </div>

          {/* Preview Info */}
          {scheduledDate && scheduledTime && (
            <div className="p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg text-xs space-y-1">
              <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                <User size={14} />
                <span>Will be posted to: Personal Profile</span>
              </div>
              <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                <Clock size={14} />
                <span>Scheduled for: {new Date(`${scheduledDate}T${scheduledTime}`).toLocaleString('en-US', { 
                  weekday: 'short',
                  month: 'short', 
                  day: 'numeric',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit'
                })}</span>
              </div>
            </div>
          )}

          {/* Loading Message */}
          {loadingMessage && (
            <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin flex-shrink-0" />
                <p className="text-sm text-blue-600 dark:text-blue-400">{loadingMessage}</p>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="submit"
              disabled={loading || !postContent.trim()}
              className="flex-1 px-6 py-3 bg-[#0077b5] text-white rounded-lg font-semibold text-sm hover:bg-[#006399] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  {loadingMessage || (editingPostId ? 'Updating...' : 'Scheduling...')}
                </>
              ) : (
                <>
                  <Calendar size={18} />
                  {editingPostId ? 'Update Post' : 'Schedule Post'}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="px-6 py-3 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg font-semibold text-sm hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
