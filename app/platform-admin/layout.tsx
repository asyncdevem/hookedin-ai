'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function PlatformAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [user, setUser] = useState<{ name?: string; email?: string } | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (!token || !storedUser) {
      router.push('/login');
      return;
    }

    try {
      const userData = JSON.parse(storedUser);
      
      // Check if user is admin
      if (userData.role !== 'admin') {
        router.push('/dashboard');
        return;
      }

      // Check if user is platform admin (info.adnansultan@gmail.com)
      const isPlatformAdmin = userData.email?.toLowerCase() === 'info.adnansultan@gmail.com';
      
      if (!isPlatformAdmin) {
        alert('Access Denied: Platform Admin privileges required');
        router.push('/admin');
        return;
      }

      setUser(userData);
      setAuthorized(true);
    } catch {
      router.push('/login');
    }
  }, [router]);

  if (!authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-900">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-zinc-600 dark:text-zinc-400">Verifying platform admin access...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-900">
      {/* Platform Admin Header */}
      <header className="border-b border-blue-200 dark:border-blue-800 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between h-16">
            {/* Logo / Brand */}
            <div className="flex items-center gap-3">
              <Link href="/platform-admin" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                <span className="text-2xl">🔐</span>
                <div>
                  <h1 className="text-lg font-bold text-blue-900 dark:text-blue-100">
                    Platform Admin
                  </h1>
                  <p className="text-xs text-blue-600 dark:text-blue-400">Secure Access Area</p>
                </div>
              </Link>
            </div>

            {/* Right Side */}
            <div className="flex items-center gap-4">
              <span className="text-sm text-blue-700 dark:text-blue-300 hidden sm:block">
                {user?.name || user?.email || 'Platform Admin'}
              </span>
              <Link
                href="/admin"
                className="px-3 py-1.5 text-sm bg-white dark:bg-zinc-800 border border-blue-300 dark:border-blue-600 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/30 text-blue-700 dark:text-blue-300 transition-colors"
              >
                ← Back to Admin
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {children}
      </main>

      {/* Footer Warning */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-4 mt-12">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>⚠️</span>
            <span>Platform Admin Area - All actions are logged and auditable</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
