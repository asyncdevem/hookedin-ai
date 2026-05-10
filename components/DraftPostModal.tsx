'use client';

import { useState } from 'react';
import { X, Calendar, Save, Clock } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface DraftPostModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: Date | null;
  onRefresh?: () => void;
}

export default function DraftPostModal({
  isOpen,
  onClose,
  selectedDate,
  onRefresh,
}: DraftPostModalProps) {
  const router = useRouter();
  const [postContent, setPostContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [error, setError] = useState('');
  const [scheduledTime, setScheduledTime] = useState('09:00');

  const handleSaveDraft = async () => {
    if (!postContent.trim()) {
      setError('Please enter some content');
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
          rawContent: postContent,
          formattedContent: postContent,
          postType: 'draft',
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to save draft');
      }

      const data = await res.json();
      
      // Redirect to the post detail page where they can edit/format it
      router.push(`/dashboard/post/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft');
    } finally {
      setSaving(false);
    }
  };

  const handleSchedule = async () => {
    if (!postContent.trim()) {
      setError('Please enter some content');
      return;
    }

    if (!selectedDate) {
      setError('No date selected');
      return;
    }

    setScheduling(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      
      // First create the post
      const postRes = await fetch('/api/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          rawContent: postContent,
          formattedContent: postContent,
          postType: 'draft',
        }),
      });

      if (!postRes.ok) {
        throw new Error('Failed to create post');
      }

      const postData = await postRes.json();

      // Then schedule it
      const [hours, minutes] = scheduledTime.split(':');
      const scheduledDateTime = new Date(selectedDate);
      scheduledDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);

      const scheduleRes = await fetch('/api/schedule/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          postContent: postContent,
          scheduledFor: scheduledDateTime.toISOString(),
        }),
      });

      if (!scheduleRes.ok) {
        throw new Error('Failed to schedule post');
      }

      // Close modal and refresh calendar
      onClose();
      if (onRefresh) {
        onRefresh();
      } else {
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule post');
    } finally {
      setScheduling(false);
    }
  };

  if (!isOpen) return null;

  const formattedDate = selectedDate 
    ? selectedDate.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      })
    : '';

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#252540] rounded-xl shadow-2xl max-w-2xl w-full border border-[#74739E]/20 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[#74739E]/20 sticky top-0 bg-white dark:bg-[#252540] z-10">
          <div>
            <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
              Create New Post
            </h3>
            {selectedDate && (
              <div className="flex items-center gap-2 mt-1 text-sm text-[#74739E] dark:text-[#9493b8]">
                <Calendar size={14} />
                <span>{formattedDate}</span>
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-[#74739E] hover:text-[#2B2B6F] dark:hover:text-white transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Info Box */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <p className="text-sm text-blue-800 dark:text-blue-300">
              <strong>Quick Create:</strong> Write your post and either save it as a draft for later editing, or schedule it directly for {selectedDate ? 'this date' : 'a specific date'}.
            </p>
          </div>

          {/* Post Content */}
          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              Post Content
            </label>
            <textarea
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder="Write your LinkedIn post here...

Example:
🚀 Excited to share my latest project!

After months of hard work, we've finally launched...

#LinkedIn #Tech #Innovation"
              rows={12}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] resize-none"
            />
            <div className="flex justify-between items-center mt-2">
              <span className="text-xs text-[#74739E] dark:text-[#9493b8]">
                {postContent.length} characters
              </span>
              <span className="text-xs text-[#74739E] dark:text-[#9493b8]">
                Recommended: 150-300 characters for best engagement
              </span>
            </div>
          </div>

          {/* Schedule Time (only show if scheduling) */}
          {selectedDate && (
            <div>
              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                Schedule Time
              </label>
              <div className="flex items-center gap-2">
                <Clock size={20} className="text-[#74739E] dark:text-[#9493b8]" />
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                />
                <span className="text-sm text-[#74739E] dark:text-[#9493b8]">
                  {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <p className="text-sm text-red-800 dark:text-red-300">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-[#74739E]/20 sticky bottom-0 bg-white dark:bg-[#252540]">
          <button
            onClick={onClose}
            disabled={saving || scheduling}
            className="px-4 py-3 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all font-medium disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSaveDraft}
            disabled={saving || scheduling || !postContent.trim()}
            className="flex-1 px-4 py-3 border border-[#22AEAF] text-[#22AEAF] rounded-lg hover:bg-[#22AEAF]/10 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <div className="loader" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div>
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save size={20} />
                <span>Save as Draft</span>
              </>
            )}
          </button>
          <button
            onClick={handleSchedule}
            disabled={saving || scheduling || !postContent.trim()}
            className="flex-1 px-4 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {scheduling ? (
              <>
                <div className="loader" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div>
                <span>Scheduling...</span>
              </>
            ) : (
              <>
                <Clock size={20} />
                <span>Schedule Post</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
