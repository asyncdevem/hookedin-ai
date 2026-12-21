'use client';

import { useState, Suspense, type ComponentProps } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import CalendarView, { type ScheduledPost } from '@/components/CalendarView';
import ScheduleModal from '@/components/ScheduleModal';
import { Plus } from 'lucide-react';
import { buttonClass } from '@/components/ui/primitives';

export const dynamic = 'force-dynamic';

function SchedulePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // /schedule?content=... (from a dashboard draft) opens the dialog prefilled.
  // searchParams values are already decoded, so they are used as-is.
  const [prefilledContent, setPrefilledContent] = useState<string>(() => searchParams.get('content') ?? '');
  const [isModalOpen, setIsModalOpen] = useState(() => !!searchParams.get('content'));
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingPost, setEditingPost] = useState<{
    id: string;
    content: string;
    scheduledFor: Date;
    media: ComponentProps<typeof ScheduleModal>['initialMedia'];
  } | null>(null);

  const handleScheduleClick = (date: Date) => {
    setSelectedDate(date);
    setEditingPost(null);
    setIsModalOpen(true);
  };

  const handleEditPost = (post: ScheduledPost) => {
    setEditingPost({
      id: post.id,
      content: post.postContent,
      scheduledFor: new Date(post.scheduledFor),
      media:
        post.hasMedia && post.mediaUrl
          ? { type: (post.mediaType as 'image' | 'video' | 'document' | 'article') || 'image', url: post.mediaUrl, title: post.mediaTitle ?? undefined }
          : null,
    });
    setSelectedDate(new Date(post.scheduledFor));
    setIsModalOpen(true);
  };

  const handleDeletePost = () => {
    // Refresh calendar after deletion
    setRefreshKey((prev) => prev + 1);
  };

  const handleSuccess = () => {
    // Refresh the calendar
    setRefreshKey((prev) => prev + 1);
    setPrefilledContent('');
    setEditingPost(null);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    setPrefilledContent('');
    setEditingPost(null);
    // Clear URL params
    if (searchParams.has('content')) {
      router.replace('/schedule');
    }
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Calendar</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Scheduled posts by day. Pick a day to schedule something new.
              </p>
            </div>
            <button
              onClick={() => {
                setSelectedDate(null);
                setEditingPost(null);
                setIsModalOpen(true);
              }}
              className={buttonClass('primary')}
            >
              <Plus className="w-4 h-4" aria-hidden />
              Schedule a post
            </button>
          </div>

          {/* Calendar */}
          <CalendarView
            key={refreshKey}
            onScheduleClick={handleScheduleClick}
            onPostClick={handleEditPost}
            onEditPost={handleEditPost}
            onDeletePost={handleDeletePost}
          />

          {/* Schedule Modal */}
          <ScheduleModal
            isOpen={isModalOpen}
            onClose={handleClose}
            onSuccess={handleSuccess}
            initialDate={selectedDate || undefined}
            initialContent={prefilledContent || editingPost?.content}
            initialMedia={editingPost?.media ?? null}
            editingPostId={editingPost?.id}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}


export default function SchedulePage() {
  return (
    <Suspense fallback={
      <DashboardLayout>
        <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Calendar</h1>
              <div className="mt-2 h-4 w-64 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" aria-hidden />
            </div>
          </div>
        </div>
      </DashboardLayout>
    }>
      <SchedulePageContent />
    </Suspense>
  );
}
