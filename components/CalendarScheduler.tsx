'use client';

import { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Plus, Calendar as CalendarIcon, Clock, Building2 } from 'lucide-react';
import SchedulePostModal from './SchedulePostModal';
import ScheduledPostCard from './ScheduledPostCard';
import DraftPostModal from './DraftPostModal';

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
}

interface CalendarSchedulerProps {
  scheduledPosts: ScheduledPost[];
  onSchedule: (postContent: string, scheduledFor: Date, postAsPage?: boolean, organizationId?: string, organizationName?: string) => Promise<any>;
  onUpdate: (id: string, scheduledFor: Date) => Promise<any>;
  onDelete: (id: string) => Promise<void>;
  onRefresh?: () => void;
}

export default function CalendarScheduler({
  scheduledPosts,
  onSchedule,
  onUpdate,
  onDelete,
  onRefresh,
}: CalendarSchedulerProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [editingPost, setEditingPost] = useState<ScheduledPost | null>(null);
  const [view, setView] = useState<'month' | 'week' | 'list'>('month');

  // Calendar calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();

  // Get posts for a specific date
  const getPostsForDate = (date: Date) => {
    const dateStr = date.toDateString();
    return scheduledPosts.filter(post => {
      const postDate = new Date(post.scheduledFor);
      return postDate.toDateString() === dateStr;
    });
  };

  // Generate calendar days
  const calendarDays = useMemo(() => {
    const days = [];
    
    // Previous month days
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      days.push({
        day: prevMonthDays - i,
        isCurrentMonth: false,
        date: new Date(year, month - 1, prevMonthDays - i),
      });
    }
    
    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      days.push({
        day,
        isCurrentMonth: true,
        date: new Date(year, month, day),
      });
    }
    
    // Next month days to fill the grid
    const remainingDays = 42 - days.length; // 6 rows × 7 days
    for (let day = 1; day <= remainingDays; day++) {
      days.push({
        day,
        isCurrentMonth: false,
        date: new Date(year, month + 1, day),
      });
    }
    
    return days;
  }, [year, month, daysInMonth, firstDayOfMonth]);

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
  };

  const handleNewPost = () => {
    setEditingPost(null);
    setShowScheduleModal(true);
  };

  const handleEditPost = (post: ScheduledPost) => {
    setEditingPost(post);
    setShowScheduleModal(true);
  };

  const handleScheduleSubmit = async (scheduledFor: Date, postAsPage?: boolean, organizationId?: string, organizationName?: string) => {
    if (editingPost) {
      // Update existing post
      await onUpdate(editingPost.id, scheduledFor);
    } else {
      // This shouldn't happen in calendar view, but handle it
      throw new Error('Please use the post editor to create new posts');
    }
    setShowScheduleModal(false);
    setEditingPost(null);
  };

  const isToday = (date: Date) => {
    return date.toDateString() === today.toDateString();
  };

  const isPast = (date: Date) => {
    return date < today;
  };

  const selectedDatePosts = selectedDate ? getPostsForDate(selectedDate) : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Calendar Section */}
      <div className="lg:col-span-2">
        <div className="bg-white dark:bg-[#252540] rounded-xl shadow-lg border border-[#74739E]/10">
          {/* Calendar Header */}
          <div className="p-6 border-b border-[#74739E]/10">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
                {monthNames[month]} {year}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleToday}
                  className="px-4 py-2 text-sm border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
                >
                  Today
                </button>
                <button
                  onClick={handlePrevMonth}
                  className="p-2 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  onClick={handleNextMonth}
                  className="p-2 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>

            {/* View Toggle */}
            <div className="flex gap-2">
              <button
                onClick={() => setView('month')}
                className={`px-4 py-2 text-sm rounded-lg transition-all ${
                  view === 'month'
                    ? 'bg-[#22AEAF] text-white'
                    : 'text-[#74739E] dark:text-[#9493b8] hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e]'
                }`}
              >
                Month
              </button>
              <button
                onClick={() => setView('list')}
                className={`px-4 py-2 text-sm rounded-lg transition-all ${
                  view === 'list'
                    ? 'bg-[#22AEAF] text-white'
                    : 'text-[#74739E] dark:text-[#9493b8] hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e]'
                }`}
              >
                List
              </button>
            </div>
          </div>

          {/* Calendar Grid */}
          {view === 'month' ? (
            <div className="p-6">
              {/* Day Headers */}
              <div className="grid grid-cols-7 gap-2 mb-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                  <div
                    key={day}
                    className="text-center text-sm font-semibold text-[#74739E] dark:text-[#9493b8] py-2"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Days */}
              <div className="grid grid-cols-7 gap-2">
                {calendarDays.map((dayInfo, index) => {
                  const posts = getPostsForDate(dayInfo.date);
                  const isSelected = selectedDate?.toDateString() === dayInfo.date.toDateString();
                  const isTodayDate = isToday(dayInfo.date);
                  const isPastDate = isPast(dayInfo.date);

                  return (
                    <button
                      key={index}
                      onClick={() => !isPastDate && handleDateClick(dayInfo.date)}
                      disabled={isPastDate}
                      className={`
                        relative min-h-[80px] p-2 rounded-lg border transition-all
                        ${!dayInfo.isCurrentMonth ? 'opacity-40' : ''}
                        ${isPastDate ? 'cursor-not-allowed opacity-50 bg-gray-100 dark:bg-gray-800' : ''}
                        ${isSelected && !isPastDate
                          ? 'border-[#22AEAF] bg-[#22AEAF]/10 dark:bg-[#22AEAF]/20' 
                          : 'border-[#74739E]/10'
                        }
                        ${!isPastDate && !isSelected ? 'hover:border-[#22AEAF]/50 hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e]' : ''}
                        ${isTodayDate ? 'ring-2 ring-[#22AEAF] ring-offset-2 dark:ring-offset-[#252540]' : ''}
                      `}
                    >
                      <div className="flex flex-col h-full">
                        <span className={`
                          text-sm font-medium mb-1
                          ${isTodayDate 
                            ? 'text-[#22AEAF] font-bold' 
                            : isPastDate 
                              ? 'text-[#74739E]/30 dark:text-[#9493b8]/30 line-through'
                              : 'text-[#2B2B6F] dark:text-white'
                          }
                        `}>
                          {dayInfo.day}
                        </span>
                        
                        {posts.length > 0 && (
                          <div className="flex flex-col gap-1 mt-auto">
                            {posts.slice(0, 2).map(post => (
                              <div key={post.id} className="flex items-center gap-1">
                                <div
                                  className={`
                                    flex-1 h-1.5 rounded-full
                                    ${post.status === 'pending' ? 'bg-yellow-400' : ''}
                                    ${post.status === 'posted' ? 'bg-green-400' : ''}
                                    ${post.status === 'failed' ? 'bg-red-400' : ''}
                                  `}
                                />
                                {post.postAsPage && (
                                  <Building2 size={8} className="text-[#22AEAF] flex-shrink-0" />
                                )}
                              </div>
                            ))}
                            {posts.length > 2 && (
                              <span className="text-xs text-[#74739E] dark:text-[#9493b8]">
                                +{posts.length - 2}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* List View */
            <div className="p-6 space-y-3 max-h-[600px] overflow-y-auto">
              {scheduledPosts.length === 0 ? (
                <div className="text-center py-12">
                  <CalendarIcon className="mx-auto mb-3 text-[#74739E] dark:text-[#9493b8]" size={48} />
                  <p className="text-[#74739E] dark:text-[#9493b8]">
                    No scheduled posts yet
                  </p>
                </div>
              ) : (
                scheduledPosts
                  .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime())
                  .map(post => (
                    <ScheduledPostCard
                      key={post.id}
                      post={post}
                      onEdit={handleEditPost}
                      onDelete={onDelete}
                    />
                  ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sidebar - Selected Date Details */}
      <div className="lg:col-span-1">
        <div className="bg-white dark:bg-[#252540] rounded-xl shadow-lg border border-[#74739E]/10 p-6 sticky top-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-[#2B2B6F] dark:text-white">
              {selectedDate ? (
                <>
                  {monthNames[selectedDate.getMonth()]} {selectedDate.getDate()}
                  {isToday(selectedDate) && (
                    <span className="ml-2 text-sm text-[#22AEAF]">(Today)</span>
                  )}
                </>
              ) : (
                'Select a Date'
              )}
            </h3>
          </div>

          {selectedDate ? (
            <div className="space-y-4">
              {isPast(selectedDate) && selectedDatePosts.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="mx-auto mb-3 text-red-400" size={32} />
                  <p className="text-sm text-red-600 dark:text-red-400 mb-2 font-medium">
                    Cannot schedule posts in the past
                  </p>
                  <p className="text-xs text-[#74739E] dark:text-[#9493b8]">
                    Please select today or a future date to schedule posts
                  </p>
                </div>
              ) : selectedDatePosts.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="mx-auto mb-3 text-[#74739E] dark:text-[#9493b8]" size={32} />
                  <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-4">
                    No posts scheduled for this date
                  </p>
                  <button
                    onClick={() => {
                      setShowDraftModal(true);
                    }}
                    className="w-full px-4 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium flex items-center justify-center gap-2"
                  >
                    <Plus size={20} />
                    Create Draft for This Date
                  </button>
                  <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-3">
                    Or schedule posts from your existing drafts
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto">
                  {selectedDatePosts
                    .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime())
                    .map(post => (
                      <ScheduledPostCard
                        key={post.id}
                        post={post}
                        onEdit={handleEditPost}
                        onDelete={onDelete}
                        compact
                      />
                    ))}
                </div>
              )}

              {/* Quick Stats */}
              <div className="pt-4 border-t border-[#74739E]/10">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-2xl font-bold text-yellow-500">
                      {scheduledPosts.filter(p => p.status === 'pending').length}
                    </div>
                    <div className="text-xs text-[#74739E] dark:text-[#9493b8]">Pending</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-green-500">
                      {scheduledPosts.filter(p => p.status === 'posted').length}
                    </div>
                    <div className="text-xs text-[#74739E] dark:text-[#9493b8]">Posted</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-red-500">
                      {scheduledPosts.filter(p => p.status === 'failed').length}
                    </div>
                    <div className="text-xs text-[#74739E] dark:text-[#9493b8]">Failed</div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <CalendarIcon className="mx-auto mb-3 text-[#74739E] dark:text-[#9493b8]" size={48} />
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                Click on a date to view scheduled posts
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Schedule Modal */}
      {editingPost && (
        <SchedulePostModal
          isOpen={showScheduleModal}
          onClose={() => {
            setShowScheduleModal(false);
            setEditingPost(null);
          }}
          postContent={editingPost.postContent}
          onSchedule={handleScheduleSubmit}
          initialDate={new Date(editingPost.scheduledFor)}
        />
      )}

      {/* Draft Post Modal */}
      <DraftPostModal
        isOpen={showDraftModal}
        onClose={() => setShowDraftModal(false)}
        selectedDate={selectedDate}
        onRefresh={onRefresh}
      />
    </div>
  );
}
