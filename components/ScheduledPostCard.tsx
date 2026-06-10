'use client';

import { useState } from 'react';
import { Clock, CheckCircle, XCircle, Trash2, Edit2, ChevronDown, ChevronUp, Building2, Image, Video, FileText, Link } from 'lucide-react';

interface ScheduledPost {
  id: string;
  postContent: string;
  scheduledFor: string;
  status: 'pending' | 'posted' | 'failed';
  linkedinPostId?: string;
  errorMessage?: string;
  createdAt: string;
  postAsPage?: boolean;
  organizationName?: string;
  hasMedia?: boolean;
  mediaType?: string;
  mediaUrl?: string;
  mediaTitle?: string;
}

interface ScheduledPostCardProps {
  post: ScheduledPost;
  onEdit: (post: ScheduledPost) => void;
  onDelete: (id: string) => void;
  compact?: boolean;
}

export default function ScheduledPostCard({
  post,
  onEdit,
  onDelete,
  compact = false,
}: ScheduledPostCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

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

    return relativeTime;
  };

  const getStatusIcon = () => {
    switch (post.status) {
      case 'pending':
        return <Clock size={14} className="text-yellow-500" />;
      case 'posted':
        return <CheckCircle size={14} className="text-green-500" />;
      case 'failed':
        return <XCircle size={14} className="text-red-500" />;
    }
  };

  const getStatusText = () => {
    switch (post.status) {
      case 'pending':
        return 'Pending';
      case 'posted':
        return 'Posted';
      case 'failed':
        return 'Failed';
    }
  };

  const getStatusColor = () => {
    switch (post.status) {
      case 'pending':
        return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300';
      case 'posted':
        return 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300';
      case 'failed':
        return 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300';
    }
  };

  const getMediaIcon = () => {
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

  const previewContent = post.postContent.length > (compact ? 80 : 150)
    ? post.postContent.substring(0, compact ? 80 : 150) + '...'
    : post.postContent;

  const relativeTime = formatDateTime(post.scheduledFor);

  return (
    <div className={`
      bg-white dark:bg-[#1a1a2e] rounded-lg border border-[#74739E]/10 
      hover:border-[#22AEAF]/30 transition-all
      ${compact ? 'p-3' : 'p-4'}
    `}>
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2 flex-1 flex-wrap">
          {getStatusIcon()}
          <span className={`text-xs px-2 py-0.5 rounded-full ${getStatusColor()}`}>
            {getStatusText()}
          </span>
          {post.postAsPage && post.organizationName && (
            <div className="flex items-center gap-1 text-xs text-[#22AEAF] bg-[#22AEAF]/10 px-2 py-0.5 rounded-full">
              <Building2 size={12} />
              <span>{post.organizationName}</span>
            </div>
          )}
          {post.hasMedia && getMediaIcon() && (
            <div className="flex items-center gap-1 text-xs text-[#74739E] dark:text-[#9493b8] bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
              {getMediaIcon()}
              <span>{post.mediaTitle || post.mediaType}</span>
            </div>
          )}
          {post.status === 'pending' && relativeTime && (
            <span className="text-xs text-[#74739E] dark:text-[#9493b8]">
              {relativeTime}
            </span>
          )}
        </div>
        
        {post.status === 'pending' && (
          <div className="flex gap-1">
            <button
              onClick={() => onEdit(post)}
              className="p-1.5 text-[#22AEAF] hover:bg-[#22AEAF]/10 rounded transition-all"
              title="Reschedule"
            >
              <Edit2 size={14} />
            </button>
            <button
              onClick={() => {
                if (confirm('Are you sure you want to cancel this scheduled post?')) {
                  onDelete(post.id);
                }
              }}
              className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-all"
              title="Cancel schedule"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </div>

      <div className="mb-2">
        <div className="flex items-center gap-2 text-xs text-[#74739E] dark:text-[#9493b8] mb-2">
          <Clock size={12} />
          <span>{formatTime(post.scheduledFor)}</span>
        </div>
        
        <div 
          className="cursor-pointer"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <p className={`text-sm text-[#2B2B6F] dark:text-white whitespace-pre-wrap ${compact ? 'text-xs' : ''}`}>
            {isExpanded ? post.postContent : previewContent}
          </p>
          {post.postContent.length > (compact ? 80 : 150) && (
            <button className="flex items-center gap-1 text-xs text-[#22AEAF] hover:underline mt-1">
              {isExpanded ? (
                <>
                  <ChevronUp size={12} />
                  Show less
                </>
              ) : (
                <>
                  <ChevronDown size={12} />
                  Show more
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {post.status === 'failed' && post.errorMessage && (
        <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-xs text-red-800 dark:text-red-300">
          <strong>Error:</strong> {post.errorMessage}
        </div>
      )}

      {post.status === 'posted' && post.linkedinPostId && (
        <div className="mt-2 flex items-center gap-1 text-xs text-green-700 dark:text-green-400">
          <CheckCircle size={12} />
          <span>Posted to LinkedIn</span>
        </div>
      )}
    </div>
  );
}
