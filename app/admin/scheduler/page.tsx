'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { RefreshCw, Play, Clock, CheckCircle, XCircle } from 'lucide-react';

interface SchedulerStats {
  totalPending: number;
  totalPosted: number;
  totalFailed: number;
  nextScheduled: string | null;
  lastProcessed: string | null;
}

export default function SchedulerAdminPage() {
  const router = useRouter();
  const [stats, setStats] = useState<SchedulerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [lastTrigger, setLastTrigger] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (!token || !userStr) {
      router.push('/login');
      return;
    }

    const user = JSON.parse(userStr);
    if (user.role !== 'admin') {
      router.push('/dashboard');
      return;
    }

    fetchStats(token);
  }, [router]);

  const fetchStats = async (token: string) => {
    try {
      const res = await fetch('/api/admin/scheduler/stats', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (error) {
      console.error('Failed to fetch scheduler stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleManualTrigger = async () => {
    setProcessing(true);
    const token = localStorage.getItem('token');
    
    try {
      const res = await fetch('/api/admin/scheduler/trigger', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setLastTrigger(new Date().toISOString());
        alert(`Scheduler triggered successfully!\nProcessed: ${data.processed}\nFailed: ${data.failed}`);
        if (token) {
          fetchStats(token);
        }
      } else {
        alert(`Failed to trigger scheduler: ${data.error}`);
      }
    } catch (error) {
      alert('Failed to trigger scheduler');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e] flex items-center justify-center">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-[#74739E] dark:text-[#9493b8]">Loading scheduler stats...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-[#2B2B6F] dark:text-white">Scheduler Monitor</h1>
          <Link href="/admin" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
            Back to Admin
          </Link>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Pending Posts */}
          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg border border-[#74739E]/10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white">Pending</h3>
              <Clock className="text-yellow-500" size={24} />
            </div>
            <div className="text-4xl font-bold text-yellow-500 mb-2">
              {stats?.totalPending || 0}
            </div>
            <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
              Posts waiting to be published
            </p>
          </div>

          {/* Posted */}
          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg border border-[#74739E]/10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white">Posted</h3>
              <CheckCircle className="text-green-500" size={24} />
            </div>
            <div className="text-4xl font-bold text-green-500 mb-2">
              {stats?.totalPosted || 0}
            </div>
            <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
              Successfully published posts
            </p>
          </div>

          {/* Failed */}
          <div className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg border border-[#74739E]/10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white">Failed</h3>
              <XCircle className="text-red-500" size={24} />
            </div>
            <div className="text-4xl font-bold text-red-500 mb-2">
              {stats?.totalFailed || 0}
            </div>
            <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
              Posts that failed to publish
            </p>
          </div>
        </div>

        {/* Scheduler Info */}
        <div className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg border border-[#74739E]/10 mb-6">
          <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-4">
            Scheduler Information
          </h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-[#74739E]/10">
              <span className="text-[#74739E] dark:text-[#9493b8]">Next Scheduled Post</span>
              <span className="font-medium text-[#2B2B6F] dark:text-white">
                {stats?.nextScheduled 
                  ? new Date(stats.nextScheduled).toLocaleString()
                  : 'No posts scheduled'}
              </span>
            </div>
            
            <div className="flex items-center justify-between py-3 border-b border-[#74739E]/10">
              <span className="text-[#74739E] dark:text-[#9493b8]">Last Processed</span>
              <span className="font-medium text-[#2B2B6F] dark:text-white">
                {stats?.lastProcessed 
                  ? new Date(stats.lastProcessed).toLocaleString()
                  : 'Never'}
              </span>
            </div>
            
            <div className="flex items-center justify-between py-3">
              <span className="text-[#74739E] dark:text-[#9493b8]">Last Manual Trigger</span>
              <span className="font-medium text-[#2B2B6F] dark:text-white">
                {lastTrigger 
                  ? new Date(lastTrigger).toLocaleString()
                  : 'Never'}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="bg-white dark:bg-[#252540] rounded-xl p-6 shadow-lg border border-[#74739E]/10">
          <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-4">
            Actions
          </h3>
          
          <div className="flex gap-4">
            <button
              onClick={handleManualTrigger}
              disabled={processing}
              className="flex items-center gap-2 px-6 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {processing ? (
                <>
                  <RefreshCw className="animate-spin" size={20} />
                  Processing...
                </>
              ) : (
                <>
                  <Play size={20} />
                  Trigger Scheduler Now
                </>
              )}
            </button>
            
            <button
              onClick={() => {
                const token = localStorage.getItem('token');
                if (token) fetchStats(token);
              }}
              className="flex items-center gap-2 px-6 py-3 border-2 border-[#74739E]/30 text-[#2B2B6F] dark:text-white rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all font-medium"
            >
              <RefreshCw size={20} />
              Refresh Stats
            </button>
          </div>

          <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <p className="text-sm text-blue-800 dark:text-blue-300">
              <strong>Note:</strong> The scheduler runs automatically every minute via middleware. 
              Use "Trigger Now" to force immediate processing of pending posts.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
