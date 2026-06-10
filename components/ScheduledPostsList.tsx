'use client';

import { useState } from 'react';
import { Calendar, Clock, CheckCircle, XCircle, Trash2, Edit2, Image, Video, FileText, Link } from 'lucide-react';

interface ScheduledPost {
  id: string;
  postContent: string;
  scheduledFor: string;
  status: 'pending' | 'posted' | 'failed';
  linkedinPostId?: string;
  errorMessage?: string;
  createdAt: string;
  hasMedia?: boolean;
  mediaType?: string;
  mediaUrl?: string;
  mediaTitle?: string;
}

interface ScheduledPostsListProps {
  scheduledPosts: ScheduledPost[];
  onDelete: (id: string) => void;
  onEdit: (post: ScheduledPost) => void;
}

export default function ScheduledPostsList({
  scheduledPosts,
  onDelete,
  onEdit,
}: ScheduledPostsListProps) {
  const [expandedPost, setExpandedPost] = useState<string | null>(null);

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    const dateStr = date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
    const timeStr = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    let relativeTime = '';
    if (diffMs < 0) {
      relativeTime = 'Past due';
    } else if (diffMins < 60) {
      relativeTime = `in ${diffMins} min${diffMins !== 1 ? 's' : ''}`;
    } else if (diffHours < 24) {
      relativeTime = `in ${diffHours} hour${diffHours !== 1 ? 's' : ''}`;
    } else if (diffDays < 7) {
      relativeTime = `in ${diffDays} day${diffDays !== 1 ? 's' : ''}`;
    }

    return { dateStr, timeStr, relativeTime };
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300 text-xs rounded-full">
            <Clock size={12} />
            Pending
          </span>
        );
      case 'posted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 text-xs rounded-full">
            <CheckCircle size={12} />
            Posted
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300 text-xs rounded-full">
            <XCircle size={12} />
            Failed
          </span>
        );
      default:
        return null;
    }
  };

  const getMediaIcon = (post: ScheduledPost) => {
    if (!post.hasMedia || !post.mediaType) return null;
    switch (post.mediaType) {
      case 'image':
        return <Image size={12} className="text-blue-500" />;
      case 'video':
        return <Video size={12} className="text-purple-500" />;
      case 'document':
        return <FileText size={12} className="text-orange-500" />;
      case 'article':
        return <Link size={12} className="text-green-500" />;
      default:
        return null;
    }
  };

  if (scheduledPosts.length === 0) {
    return (
      <div className="text-center py-8 bg-white dark:bg-[#252540] rounded-xl border border-[#74739E]/10">
        <Calendar className="mx-auto mb-3 text-[#74739E] dark:text-[#9493b8]" size={48} />
        <p className="text-[#74739E] dark:text-[#9493b8]">
          No scheduled posts yet. Schedule your first post!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {scheduledPosts.map((post) => {
        const { dateStr, timeStr, relativeTime } = formatDateTime(post.scheduledFor);
        const isExpanded = expandedPost === post.id;
        const previewContent = post.postContent.length > 150
          ? post.postContent.substring(0, 150) + '...'
          : post.postContent;

        return (
          <div
            key={post.id}
            className="bg-white dark:bg-[#252540] rounded-xl p-5 shadow-sm hover:shadow-md transition-all border border-[#74739E]/10"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  {getStatusBadge(post.status)}
                  {post.hasMedia && getMediaIcon(post) && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 dark:bg-gray-800 text-[#74739E] dark:text-[#9493b8] text-xs rounded-full">
                      {getMediaIcon(post)}
                      <span>{post.mediaTitle || post.mediaType}</span>
                    </span>
                  )}
                  {post.status === 'pending' && relativeTime && (
                    <span className="text-xs text-[#74739E] dark:text-[#9493b8]">
                      {relativeTime}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-sm text-[#74739E] dark:text-[#9493b8]">
                  <span className="flex items-center gap-1">
                    <Calendar size={14} />
                    {dateStr}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={14} />
                    {timeStr}
                  </span>
                </div>
              </div>
              
              {post.status === 'pending' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => onEdit(post)}
                    className="p-2 text-[#22AEAF] hover:bg-[#22AEAF]/10 rounded-lg transition-all"
                    title="Edit"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    onClick={() => onDelete(post.id)}
                    className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                    title="Delete"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>

            <div
              className="cursor-pointer"
              onClick={() => setExpandedPost(isExpanded ? null : post.id)}
            >
              <p className="text-sm text-[#2B2B6F] dark:text-white whitespace-pre-wrap">
                {isExpanded ? post.postContent : previewContent}
              </p>
              {post.postContent.length > 150 && (
                <button className="text-xs text-[#22AEAF] hover:underline mt-2">
                  {isExpanded ? 'Show less' : 'Show more'}
                </button>
              )}
            </div>

            {post.status === 'failed' && post.errorMessage && (
              <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                <p className="text-xs text-red-800 dark:text-red-300">
                  <strong>Error:</strong> {post.errorMessage}
                </p>
              </div>
            )}

            {post.status === 'posted' && post.linkedinPostId && (
              <div className="mt-3 flex items-center gap-2 text-xs text-green-700 dark:text-green-400">
                <CheckCircle size={14} />
                <span>Successfully posted to LinkedIn</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
