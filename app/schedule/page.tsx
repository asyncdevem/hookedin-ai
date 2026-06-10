'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import CalendarScheduler from '@/components/CalendarScheduler';
import { Calendar, ArrowLeft } from 'lucide-react';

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

export default function SchedulePage() {
  const router = useRouter();
  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPaidUser, setIsPaidUser] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (!token) {
      router.push('/login');
      return;
    }

    if (userStr) {
      const user = JSON.parse(userStr);
      setIsPaidUser(user.isPaid || user.subscriptionTier !== 'free');
    }

    fetchScheduledPosts(token);
  }, [router]);

  const fetchScheduledPosts = async (token: string) => {
    try {
      const res = await fetch('/api/schedule', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      setScheduledPosts(data);
    } catch (error) {
      console.error('Failed to fetch scheduled posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSchedulePost = async (postContent: string, scheduledFor: Date, postAsPage?: boolean, organizationId?: string, organizationName?: string, media?: any) => {
    const token = localStorage.getItem('token');
    
    try {
      const res = await fetch('/api/schedule/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          postContent,
          scheduledFor: scheduledFor.toISOString(),
          postAsPage,
          organizationId,
          organizationName,
          media: media || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to schedule post');
      }

      if (token) {
        await fetchScheduledPosts(token);
      }

      return data;
    } catch (error) {
      throw error;
    }
  };

  const handleUpdateScheduledPost = async (id: string, scheduledFor: Date) => {
    const token = localStorage.getItem('token');
    
    try {
      const res = await fetch(`/api/schedule/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          scheduledFor: scheduledFor.toISOString(),
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to update scheduled post');
      }

      const data = await res.json();
      
      setScheduledPosts(scheduledPosts.map(p => 
        p.id === id ? data.scheduledPost : p
      ));

      return data;
    } catch (error) {
      throw error;
    }
  };

  const handleDeleteScheduledPost = async (id: string) => {
    const token = localStorage.getItem('token');
    
    try {
      const res = await fetch(`/api/schedule/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        setScheduledPosts(scheduledPosts.filter(p => p.id !== id));
      }
    } catch (error) {
      console.error('Failed to delete scheduled post:', error);
    }
  };

  const handleRefresh = async () => {
    const token = localStorage.getItem('token');
    if (token) {
      await fetchScheduledPosts(token);
    }
  };

  if (!isPaidUser) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
        <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
          <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
            <h1 className="text-2xl font-bold text-[#2B2B6F] dark:text-white">HookedIn</h1>
            <Link href="/dashboard" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
              Back to Dashboard
            </Link>
          </div>
        </nav>

        <main className="max-w-4xl mx-auto px-6 py-12">
          <div className="bg-white dark:bg-[#252540] rounded-xl shadow-lg p-12 text-center">
            <div className="w-20 h-20 bg-gradient-to-br from-[#22AEAF] to-[#2B2B6F] rounded-full flex items-center justify-center mx-auto mb-6">
              <Calendar className="text-white" size={40} />
            </div>
            <h2 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-4">
              Upgrade to Access Scheduling
            </h2>
            <p className="text-[#74739E] dark:text-[#9493b8] mb-8 max-w-md mx-auto">
              Schedule your LinkedIn posts in advance with our professional calendar interface. 
              Available on Starter plan and above.
            </p>
            <div className="flex gap-4 justify-center">
              <Link
                href="/dashboard"
                className="px-6 py-3 border-2 border-[#74739E]/30 text-[#2B2B6F] dark:text-white rounded-lg font-medium hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
              >
                Back to Dashboard
              </Link>
              <Link
                href="/upgrade"
                className="px-6 py-3 bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white rounded-lg font-medium hover:shadow-lg transition-all"
              >
                Upgrade Now
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold text-[#2B2B6F] dark:text-white">HookedIn</h1>
            <span className="text-[#74739E] dark:text-[#9493b8]">|</span>
            <h2 className="text-lg text-[#74739E] dark:text-[#9493b8]">Schedule Calendar</h2>
          </div>
          <Link 
            href="/dashboard?tab=scheduled" 
            className="flex items-center gap-2 text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors"
          >
            <ArrowLeft size={16} />
            Back to Dashboard
          </Link>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="loader mx-auto mb-4"></div>
              <p className="text-[#74739E] dark:text-[#9493b8]">Loading calendar...</p>
            </div>
          </div>
        ) : (
          <CalendarScheduler
            scheduledPosts={scheduledPosts}
            onSchedule={handleSchedulePost}
            onUpdate={handleUpdateScheduledPost}
            onDelete={handleDeleteScheduledPost}
            onRefresh={handleRefresh}
          />
        )}
      </main>
    </div>
  );
}
