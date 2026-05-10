'use client';

import { useState, useEffect } from 'react';
import { Calendar, Clock, X } from 'lucide-react';

interface SchedulePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  postContent: string;
  onSchedule: (scheduledFor: Date) => Promise<void>;
  initialDate?: Date;
}

export default function SchedulePostModal({
  isOpen,
  onClose,
  postContent,
  onSchedule,
  initialDate,
}: SchedulePostModalProps) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [scheduling, setScheduling] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      // Use initialDate if provided, otherwise default to 1 hour from now
      const baseDate = initialDate || new Date(Date.now() + 60 * 60 * 1000);
      
      // Format date as YYYY-MM-DD
      const dateStr = baseDate.toISOString().split('T')[0];
      setDate(dateStr);
      
      // Format time as HH:MM
      const hours = String(baseDate.getHours()).padStart(2, '0');
      const minutes = String(baseDate.getMinutes()).padStart(2, '0');
      setTime(`${hours}:${minutes}`);
      
      setError('');
    }
  }, [isOpen, initialDate]);

  const handleSchedule = async () => {
    if (!date || !time) {
      setError('Please select both date and time');
      return;
    }

    // Combine date and time
    const scheduledDateTime = new Date(`${date}T${time}`);
    const now = new Date();
    const minScheduleTime = new Date(now.getTime() + 5 * 60 * 1000);

    if (scheduledDateTime < minScheduleTime) {
      setError('Scheduled time must be at least 5 minutes in the future');
      return;
    }

    setScheduling(true);
    setError('');

    try {
      await onSchedule(scheduledDateTime);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule post');
    } finally {
      setScheduling(false);
    }
  };

  if (!isOpen) return null;

  const previewContent = postContent.length > 200 
    ? postContent.substring(0, 200) + '...' 
    : postContent;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#252540] rounded-xl shadow-2xl max-w-lg w-full border border-[#74739E]/20">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[#74739E]/20">
          <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
            Schedule Post
          </h3>
          <button
            onClick={onClose}
            className="text-[#74739E] hover:text-[#2B2B6F] dark:hover:text-white transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Post Preview */}
          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              Post Preview
            </label>
            <div className="p-4 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg border border-[#74739E]/20">
              <p className="text-sm text-[#2B2B6F] dark:text-white whitespace-pre-wrap">
                {previewContent}
              </p>
              {postContent.length > 200 && (
                <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-2">
                  {postContent.length} characters total
                </p>
              )}
            </div>
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              <Calendar className="inline mr-2" size={16} />
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
            />
          </div>

          {/* Time Picker */}
          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              <Clock className="inline mr-2" size={16} />
              Time (Your Local Time)
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
            />
          </div>

          {/* Info Box */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <p className="text-sm text-blue-800 dark:text-blue-300">
              <strong>Note:</strong> Your post will be automatically published to LinkedIn at the scheduled time. 
              Make sure your LinkedIn account remains connected.
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <p className="text-sm text-red-800 dark:text-red-300">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-[#74739E]/20">
          <button
            onClick={onClose}
            disabled={scheduling}
            className="flex-1 px-4 py-3 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all font-medium disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSchedule}
            disabled={scheduling || !date || !time}
            className="flex-1 px-4 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {scheduling ? (
              <>
                <div className="loader" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div>
                <span>Scheduling...</span>
              </>
            ) : (
              'Schedule Post'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
