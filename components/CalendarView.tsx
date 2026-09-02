'use client';

import React, { useState, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, Building2, User, X, Plus, Trash2, Edit3, ExternalLink } from 'lucide-react';
import DeletePostModal from './DeletePostModal';

interface ScheduledPost {
  id: string;
  postContent: string;
  scheduledFor: string;
  status: 'pending' | 'posted' | 'failed' | 'cancelled';
  postAsPage: boolean;
  organizationName?: string | null;
  hasMedia: boolean;
  linkedinPostId?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}

interface CalendarViewProps {
  onScheduleClick?: (date: Date) => void;
  onPostClick?: (post: ScheduledPost) => void;
  onEditPost?: (post: ScheduledPost) => void;
  onDeletePost?: (postId: string) => void;
}

export default function CalendarView({ onScheduleClick, onPostClick, onEditPost, onDeletePost }: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPost[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [showDayPopover, setShowDayPopover] = useState(false);
  const [selectedDayPosts, setSelectedDayPosts] = useState<ScheduledPost[]>([]);
  const [popoverPosition, setPopoverPosition] = useState({ top: 0, left: 0 });
  const [deletingId, setDeletingId] = useState<string | null>(null);
  
  // Delete modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [postToDelete, setPostToDelete] = useState<ScheduledPost | null>(null);

  // Debug popover state
  useEffect(() => {
    console.log('[Calendar] Popover state changed:', {
      showDayPopover,
      postsCount: selectedDayPosts.length,
      position: popoverPosition,
    });
  }, [showDayPopover, selectedDayPosts, popoverPosition]);

  // Fetch scheduled posts
  const fetchScheduledPosts = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch('/api/schedule/list', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      if (response.ok) {
        const data = await response.json();
        setScheduledPosts(data.scheduledPosts || []);
      }
    } catch (error) {
      console.error('Error fetching scheduled posts:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScheduledPosts();
  }, []);

  // Get calendar data
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startingDayOfWeek = firstDay.getDay();

  // Generate calendar days
  const calendarDays: (number | null)[] = [];
  
  // Add empty cells for days before month starts
  for (let i = 0; i < startingDayOfWeek; i++) {
    calendarDays.push(null);
  }
  
  // Add days of the month
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(day);
  }

  // Get posts for a specific date
  const getPostsForDate = (day: number): ScheduledPost[] => {
    const dateStr = new Date(year, month, day).toDateString();
    return scheduledPosts.filter((post) => {
      const postDate = new Date(post.scheduledFor).toDateString();
      return postDate === dateStr;
    });
  };

  // Delete handler
  const handleDeletePost = async (post: ScheduledPost, e: React.MouseEvent) => {
    e.stopPropagation();
    
    // If post is posted, show the delete modal with options
    if (post.status === 'posted') {
      setPostToDelete(post);
      setShowDeleteModal(true);
      return;
    }

    // For pending/failed posts, use simple confirmation
    if (!confirm('Are you sure you want to delete this scheduled post?')) {
      return;
    }

    setDeletingId(post.id);
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/schedule/${post.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        // Refresh posts list
        await fetchScheduledPosts();
        // Update popover posts
        setSelectedDayPosts(prev => prev.filter(p => p.id !== post.id));
        // If no posts left, close popover
        if (selectedDayPosts.length <= 1) {
          setShowDayPopover(false);
        }
        if (onDeletePost) {
          onDeletePost(post.id);
        }
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to delete post');
      }
    } catch (error) {
      console.error('Error deleting post:', error);
      alert('Failed to delete post');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeletePostedPost = async (deleteFrom: 'hookedin' | 'linkedin' | 'both') => {
    if (!postToDelete) return;

    const token = localStorage.getItem('token');
    setDeletingId(postToDelete.id);

    try {
      // Delete from LinkedIn
      if (deleteFrom === 'linkedin' || deleteFrom === 'both') {
        if (postToDelete.linkedinPostId) {
          const linkedinRes = await fetch('/api/linkedin/delete', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`,
            },
            body: JSON.stringify({
              linkedinPostId: postToDelete.linkedinPostId,
            }),
          });

          const linkedinData = await linkedinRes.json();
          
          if (!linkedinRes.ok && !linkedinData.warning) {
            alert(linkedinData.error || 'Failed to delete from LinkedIn');
            setDeletingId(null);
            return;
          }
        }
      }

      // Delete from HookedIn database
      if (deleteFrom === 'hookedin' || deleteFrom === 'both') {
        const res = await fetch(`/api/schedule/${postToDelete.id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` },
        });

        if (res.ok) {
          // Refresh posts list
          await fetchScheduledPosts();
          // Update popover posts
          setSelectedDayPosts(prev => prev.filter(p => p.id !== postToDelete.id));
          // If no posts left, close popover
          if (selectedDayPosts.length <= 1) {
            setShowDayPopover(false);
          }
          if (onDeletePost) {
            onDeletePost(postToDelete.id);
          }
        } else {
          const data = await res.json();
          alert(data.error || 'Failed to delete from HookedIn');
          setDeletingId(null);
          return;
        }
      }

      setShowDeleteModal(false);
      setPostToDelete(null);
    } catch (error) {
      console.error('Delete error:', error);
      alert('Failed to delete post');
    } finally {
      setDeletingId(null);
    }
  };

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  // Handle date click
  const handleDateClick = (day: number, event: React.MouseEvent<HTMLButtonElement>) => {
    const clickedDate = new Date(year, month, day);
    const posts = getPostsForDate(day);
    
    console.log('[Calendar] Day clicked:', day, 'Posts:', posts.length);
    
    if (posts.length > 0) {
      // Show popover with existing posts
      const rect = event.currentTarget.getBoundingClientRect();
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
      
      console.log('[Calendar] Button rect:', rect);
      console.log('[Calendar] Scroll:', { scrollTop, scrollLeft });
      
      // Position popover below the button, centered
      const position = {
        top: rect.bottom + scrollTop + 10,
        left: rect.left + scrollLeft + (rect.width / 2),
      };
      
      console.log('[Calendar] Popover position:', position);
      
      setPopoverPosition(position);
      setSelectedDayPosts(posts);
      setSelectedDate(clickedDate);
      setShowDayPopover(true);
    } else {
      // No posts, open schedule modal directly
      console.log('[Calendar] No posts, opening schedule modal');
      setSelectedDate(clickedDate);
      if (onScheduleClick) {
        onScheduleClick(clickedDate);
      }
    }
  };

  // Get status color
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-blue-500';
      case 'posted':
        return 'bg-green-500';
      case 'failed':
        return 'bg-red-500';
      case 'cancelled':
        return 'bg-gray-500';
      default:
        return 'bg-gray-300';
    }
  };

  const getStatusTextColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'text-blue-600';
      case 'posted':
        return 'text-green-600';
      case 'failed':
        return 'text-red-600';
      case 'cancelled':
        return 'text-gray-600';
      default:
        return 'text-gray-600';
    }
  };

  // Filter posts for list view
  const getFilteredPosts = () => {
    return scheduledPosts.sort(
      (a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime()
    );
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="space-y-6">
      {/* Debug indicator */}
      {showDayPopover && (
        <div className="fixed top-4 right-4 z-[9999] bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg">
          Popover Active! Posts: {selectedDayPosts.length}
        </div>
      )}
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-[#2A2950] dark:text-white">
          Scheduled Posts
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setView('calendar')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              view === 'calendar'
                ? 'bg-[#0077b5] text-white'
                : 'bg-white dark:bg-[#2A2950] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
            }`}
          >
            <Calendar size={18} className="inline mr-2" />
            Calendar
          </button>
          <button
            onClick={() => setView('list')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              view === 'list'
                ? 'bg-[#0077b5] text-white'
                : 'bg-white dark:bg-[#2A2950] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
            }`}
          >
            List View
          </button>
        </div>
      </div>

      {/* Calendar View */}
      {view === 'calendar' && (
        <div className="bg-white dark:bg-[#2A2950] rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          {/* Month Navigation */}
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={goToPreviousMonth}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            <div className="text-center">
              <h3 className="text-xl font-bold text-[#2A2950] dark:text-white">
                {monthNames[month]} {year}
              </h3>
            </div>
            <button
              onClick={goToNextMonth}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="flex justify-center mb-4">
            <button
              onClick={goToToday}
              className="px-4 py-2 text-sm bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              Today
            </button>
          </div>

          {/* Day Names */}
          <div className="grid grid-cols-7 gap-2 mb-2">
            {dayNames.map((day) => (
              <div
                key={day}
                className="text-center text-sm font-semibold text-gray-600 dark:text-gray-400 py-2"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((day, index) => {
              if (day === null) {
                return <div key={`empty-${index}`} className="aspect-square" />;
              }

              const posts = getPostsForDate(day);
              const isToday =
                day === new Date().getDate() &&
                month === new Date().getMonth() &&
                year === new Date().getFullYear();
              
              // Fixed: Allow clicking on today and future dates, only disable past dates
              const clickedDate = new Date(year, month, day);
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              clickedDate.setHours(0, 0, 0, 0);
              const isPast = clickedDate < today;

              return (
                <button
                  key={day}
                  onClick={(e) => {
                    if (!isPast) {
                      handleDateClick(day, e);
                    }
                  }}
                  disabled={isPast}
                  className={`aspect-square p-2 rounded-lg border transition-all relative ${
                    isToday
                      ? 'border-[#0077b5] bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 dark:border-gray-700 hover:border-[#0077b5] hover:bg-gray-50 dark:hover:bg-gray-800'
                  } ${isPast ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <div className="text-sm font-medium text-[#2A2950] dark:text-white">
                    {day}
                  </div>
                  {posts.length > 0 && (
                    <div className="absolute bottom-1 left-1/2 transform -translate-x-1/2 flex gap-1">
                      {posts.slice(0, 3).map((post, idx) => (
                        <div
                          key={idx}
                          className={`w-1.5 h-1.5 rounded-full ${getStatusColor(post.status)}`}
                          title={`${post.status.charAt(0).toUpperCase() + post.status.slice(1)}`}
                        />
                      ))}
                      {posts.length > 3 && (
                        <div className="text-xs text-gray-500">+{posts.length - 3}</div>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-6 flex items-center justify-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-blue-500" />
              <span className="text-gray-600 dark:text-gray-400">Pending</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500" />
              <span className="text-gray-600 dark:text-gray-400">Posted</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <span className="text-gray-600 dark:text-gray-400">Failed</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-gray-500" />
              <span className="text-gray-600 dark:text-gray-400">Cancelled</span>
            </div>
          </div>
        </div>
      )}

      {/* List View */}
      {view === 'list' && (
        <div className="space-y-4">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0077b5] mx-auto" />
            </div>
          ) : scheduledPosts.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-[#2A2950] rounded-xl border border-gray-200 dark:border-gray-700">
              <Calendar size={48} className="mx-auto mb-4 text-gray-400" />
              <p className="text-gray-600 dark:text-gray-400">No scheduled posts yet</p>
            </div>
          ) : (
            getFilteredPosts().map((post) => (
              <div
                key={post.id}
                className="bg-white dark:bg-[#2A2950] rounded-xl border border-gray-200 dark:border-gray-700 p-6 hover:border-[#0077b5] transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-gray-400" />
                    <span className="text-sm text-gray-600 dark:text-gray-400">
                      {new Date(post.scheduledFor).toLocaleString()}
                    </span>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusTextColor(
                      post.status
                    )} bg-${post.status === 'pending' ? 'blue' : post.status === 'posted' ? 'green' : post.status === 'failed' ? 'red' : 'gray'}-100 dark:bg-${post.status === 'pending' ? 'blue' : post.status === 'posted' ? 'green' : post.status === 'failed' ? 'red' : 'gray'}-900/20`}
                  >
                    {post.status.charAt(0).toUpperCase() + post.status.slice(1)}
                  </span>
                </div>

                <p 
                  onClick={() => onPostClick?.(post)}
                  className="text-[#2A2950] dark:text-white mb-3 line-clamp-3 cursor-pointer hover:text-[#0077b5] transition-colors"
                >
                  {post.postContent}
                </p>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                    {post.postAsPage ? (
                      <div className="flex items-center gap-1">
                        <Building2 size={14} />
                        <span>{post.organizationName}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <User size={14} />
                        <span>Personal Profile</span>
                      </div>
                    )}
                    {post.hasMedia && (
                      <span className="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
                        📷 Media
                      </span>
                    )}
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-2">
                    {(post.status === 'pending' || post.status === 'failed' || post.status === 'cancelled') && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onEditPost) {
                              onEditPost(post);
                            }
                          }}
                          className="p-2 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded-lg text-blue-600 dark:text-blue-400 transition-colors"
                          title="Edit post"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          onClick={(e) => handleDeletePost(post, e)}
                          disabled={deletingId === post.id}
                          className="p-2 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-lg text-red-600 dark:text-red-400 transition-colors disabled:opacity-50"
                          title="Delete post"
                        >
                          {deletingId === post.id ? (
                            <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>
                      </>
                    )}
                    {post.status === 'posted' && (
                      <>
                        {post.linkedinPostId && (
                          <a
                            href={`https://www.linkedin.com/feed/update/${post.linkedinPostId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-2 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded-lg text-blue-600 dark:text-blue-400 transition-colors"
                            title="View on LinkedIn"
                          >
                            <ExternalLink size={16} />
                          </a>
                        )}
                        <button
                          onClick={(e) => handleDeletePost(post, e)}
                          disabled={deletingId === post.id}
                          className="p-2 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-lg text-red-600 dark:text-red-400 transition-colors disabled:opacity-50"
                          title="Delete"
                        >
                          {deletingId === post.id ? (
                            <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {post.status === 'failed' && post.errorMessage && (
                  <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                    <p className="text-sm text-red-600 dark:text-red-400">
                      Error: {post.errorMessage}
                    </p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Day Popover - Shows posts for selected day */}
      {showDayPopover && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
            onClick={() => {
              console.log('[Calendar] Backdrop clicked, closing popover');
              setShowDayPopover(false);
            }}
          >
            {/* Popover - Centered Modal */}
            <div
              className="relative w-full max-w-md bg-white dark:bg-[#2A2950] rounded-xl border-2 border-[#0077b5] shadow-2xl max-h-[80vh] overflow-hidden"
              onClick={(e) => {
                e.stopPropagation();
                console.log('[Calendar] Popover clicked');
              }}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700 bg-blue-50 dark:bg-blue-900/20">
                <div>
                  <h3 className="font-semibold text-[#2A2950] dark:text-white">
                    {selectedDate?.toLocaleDateString('en-US', {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {selectedDayPosts.length} scheduled post{selectedDayPosts.length !== 1 ? 's' : ''}
                  </p>
                </div>
                <button
                  onClick={() => {
                    console.log('[Calendar] Close button clicked');
                    setShowDayPopover(false);
                  }}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Posts List */}
              <div className="max-h-96 overflow-y-auto">
                {selectedDayPosts.map((post) => (
                  <div
                    key={post.id}
                    className="p-4 border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Clock size={14} className="text-gray-400" />
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          {new Date(post.scheduledFor).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-semibold px-2 py-1 rounded-full ${
                          post.status === 'pending'
                            ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                            : post.status === 'posted'
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                            : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
                        }`}
                      >
                        {post.status.charAt(0).toUpperCase() + post.status.slice(1)}
                      </span>
                    </div>
                    <p
                      className="text-sm text-[#2A2950] dark:text-white line-clamp-2 cursor-pointer mb-3"
                      onClick={() => {
                        setShowDayPopover(false);
                        if (onPostClick) {
                          onPostClick(post);
                        }
                      }}
                    >
                      {post.postContent}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      {post.hasMedia && (
                        <span className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                          📷 Has media
                        </span>
                      )}
                      {(post.status === 'pending' || post.status === 'failed' || post.status === 'cancelled') && (
                        <div className="flex items-center gap-1 ml-auto">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowDayPopover(false);
                              if (onEditPost) {
                                onEditPost(post);
                              }
                            }}
                            className="p-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded text-blue-600 dark:text-blue-400 transition-colors"
                            title="Edit"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={(e) => handleDeletePost(post, e)}
                            disabled={deletingId === post.id}
                            className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-red-600 dark:text-red-400 transition-colors disabled:opacity-50"
                            title="Delete"
                          >
                            {deletingId === post.id ? (
                              <div className="w-3.5 h-3.5 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <Trash2 size={14} />
                            )}
                          </button>
                        </div>
                      )}
                      {post.status === 'posted' && (
                        <div className="flex items-center gap-1 ml-auto">
                          {post.linkedinPostId && (
                            <a
                              href={`https://www.linkedin.com/feed/update/${post.linkedinPostId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="p-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded text-blue-600 dark:text-blue-400 transition-colors"
                              title="View on LinkedIn"
                            >
                              <ExternalLink size={14} />
                            </a>
                          )}
                          <button
                            onClick={(e) => handleDeletePost(post, e)}
                            disabled={deletingId === post.id}
                            className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-red-600 dark:text-red-400 transition-colors disabled:opacity-50"
                            title="Delete from database (LinkedIn post will remain)"
                          >
                            {deletingId === post.id ? (
                              <div className="w-3.5 h-3.5 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <Trash2 size={14} />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Footer - Schedule More Button */}
              <div className="p-4 border-t border-gray-200 dark:border-gray-700">
                <button
                  onClick={() => {
                    setShowDayPopover(false);
                    if (onScheduleClick && selectedDate) {
                      onScheduleClick(selectedDate);
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[#0077b5] hover:bg-[#005885] text-white rounded-lg font-medium transition-colors"
                >
                  <Plus size={18} />
                  Schedule Another Post
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Delete Post Modal */}
      {showDeleteModal && postToDelete && (
        <DeletePostModal
          isOpen={showDeleteModal}
          onClose={() => {
            setShowDeleteModal(false);
            setPostToDelete(null);
          }}
          onDelete={handleDeletePostedPost}
          postContent={postToDelete.postContent}
          linkedinPostId={postToDelete.linkedinPostId}
        />
      )}
    </div>
  );
}
