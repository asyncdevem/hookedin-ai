'use client';

import React, { useState } from 'react';
import { Trash2, X, AlertTriangle, Loader2 } from 'lucide-react';

interface DeletePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDelete: (deleteFrom: 'hookedin' | 'linkedin' | 'both') => Promise<void>;
  postContent: string;
  linkedinPostId?: string | null;
}

export default function DeletePostModal({
  isOpen,
  onClose,
  onDelete,
  postContent,
  linkedinPostId,
}: DeletePostModalProps) {
  const [selectedOption, setSelectedOption] = useState<'hookedin' | 'linkedin' | 'both'>('hookedin');
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await onDelete(selectedOption);
      onClose();
    } catch (error) {
      console.error('Delete failed:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#1a1838] rounded-2xl shadow-2xl max-w-lg w-full">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-rose-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Delete Posted Post
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Choose where to delete this post from
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isDeleting}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors disabled:opacity-50"
          >
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Post Preview */}
          <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-700 dark:text-gray-300 line-clamp-3">
              {postContent}
            </p>
          </div>

          {/* Delete Options */}
          <div className="space-y-3">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Delete from:
            </label>

            {/* Option 1: HookedIn Only */}
            <label
              className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                selectedOption === 'hookedin'
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/20'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
            >
              <input
                type="radio"
                name="deleteOption"
                value="hookedin"
                checked={selectedOption === 'hookedin'}
                onChange={() => setSelectedOption('hookedin')}
                className="mt-1"
                disabled={isDeleting}
              />
              <div className="flex-1">
                <div className="font-semibold text-gray-900 dark:text-white text-sm">
                  HookedIn Only
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Remove from your dashboard. LinkedIn post will remain live.
                </p>
              </div>
            </label>

            {/* Option 2: LinkedIn Only */}
            {linkedinPostId && (
              <label
                className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                  selectedOption === 'linkedin'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/20'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                }`}
              >
                <input
                  type="radio"
                  name="deleteOption"
                  value="linkedin"
                  checked={selectedOption === 'linkedin'}
                  onChange={() => setSelectedOption('linkedin')}
                  className="mt-1"
                  disabled={isDeleting}
                />
                <div className="flex-1">
                  <div className="font-semibold text-gray-900 dark:text-white text-sm">
                    LinkedIn Only
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Delete the post from LinkedIn. Keep record in HookedIn.
                  </p>
                </div>
              </label>
            )}

            {/* Option 3: Both */}
            {linkedinPostId && (
              <label
                className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                  selectedOption === 'both'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/20'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                }`}
              >
                <input
                  type="radio"
                  name="deleteOption"
                  value="both"
                  checked={selectedOption === 'both'}
                  onChange={() => setSelectedOption('both')}
                  className="mt-1"
                  disabled={isDeleting}
                />
                <div className="flex-1">
                  <div className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                    Both
                    <span className="text-xs px-1.5 py-0.5 bg-rose-100 dark:bg-rose-900/30 text-rose-600 rounded">
                      Permanent
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Delete from LinkedIn and remove from HookedIn dashboard.
                  </p>
                </div>
              </label>
            )}
          </div>

          {/* Warning */}
          {(selectedOption === 'linkedin' || selectedOption === 'both') && (
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
              <p className="text-xs text-amber-800 dark:text-amber-400">
                <strong>⚠️ Warning:</strong> Deleting from LinkedIn is permanent and cannot be undone.
                {selectedOption === 'linkedin' && ' The post will remain in your HookedIn dashboard for reference.'}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-5 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 ${
              selectedOption === 'both'
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                Delete
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
