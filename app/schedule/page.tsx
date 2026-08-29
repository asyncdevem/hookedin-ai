'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CalendarView from '@/components/CalendarView';
import ScheduleModal from '@/components/ScheduleModal';

export default function SchedulePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [prefilledContent, setPrefilledContent] = useState<string>('');
  const [editingPost, setEditingPost] = useState<{ id: string; content: string; scheduledFor: Date } | null>(null);

  // Check for pre-filled content from URL params
  useEffect(() => {
    const content = searchParams.get('content');
    if (content) {
      setPrefilledContent(decodeURIComponent(content));
      setIsModalOpen(true);
    }
  }, [searchParams]);

  const handleScheduleClick = (date: Date) => {
    setSelectedDate(date);
    setEditingPost(null);
    setIsModalOpen(true);
  };

  const handleEditPost = (post: any) => {
    setEditingPost({
      id: post.id,
      content: post.postContent,
      scheduledFor: new Date(post.scheduledFor),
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
    <>
      <Header />
      <div className="min-h-screen bg-gradient-to-br from-[#f8f9fa] to-[#e9ecef] dark:from-[#1a1838] dark:to-[#2A2950] py-8 px-4">
        <div className="max-w-7xl mx-auto">
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-[#2A2950] dark:text-white mb-2">
              Content Calendar
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Schedule and manage your LinkedIn posts
            </p>
          </div>

          {/* Calendar */}
          <CalendarView
            key={refreshKey}
            onScheduleClick={handleScheduleClick}
            onPostClick={(post) => {
              // Handle post click - could open edit modal
              console.log('Post clicked:', post);
            }}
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
            editingPostId={editingPost?.id}
          />
        </div>
      </div>
      <Footer />
    </>
  );
}
