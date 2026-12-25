'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useLocalStorageValue } from '@/lib/use-local-storage';
import Link from 'next/link';
import { Menu } from 'lucide-react';
import Sidebar, { BrandMark } from './Sidebar';
import { SidebarProvider, useSidebar } from '@/contexts/SidebarContext';
import Header from '@/components/Header';

interface DashboardLayoutProps {
  children: React.ReactNode;
  publicWhenSignedOut?: boolean;
}

function DashboardLayoutContent({ children, publicWhenSignedOut = false }: DashboardLayoutProps) {
  const { isCollapsed, isMobileOpen, setIsMobileOpen } = useSidebar();
  const router = useRouter();
  const pathname = usePathname();
  const storedToken = useLocalStorageValue('token');
  // OAuth callbacks land on app pages with ?token=...; the page stores it, but
  // this layout renders first, so treat a URL token as signed in too.
  const [urlToken] = useState(() =>
    typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('token')
  );
  const token = storedToken ?? (storedToken === undefined ? undefined : urlToken);

  useEffect(() => {
    if (token === null && !publicWhenSignedOut) router.push(`/login?returnTo=${encodeURIComponent(pathname)}`);
  }, [token, router, pathname, publicWhenSignedOut]);

  if (!token) {
    if (publicWhenSignedOut) {
      return (
        <div className="min-h-screen bg-white dark:bg-[#0b0f17]">
          <Header />
          <main className="min-h-screen w-full pt-20 md:pt-24">{children}</main>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-white dark:bg-[#0b0f17] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-[#0a66c2] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm text-slate-600 dark:text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-[#0b0f17]">
      <Sidebar />

      {/* Mobile top bar (replaces the old floating menu button that covered content) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 flex items-center justify-between px-4 bg-white/95 dark:bg-[#0b0f17]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <Link href="/dashboard" aria-label="HookedIn dashboard">
          <BrandMark />
        </Link>
        <button
          onClick={() => setIsMobileOpen(true)}
          className="p-2 -mr-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Open menu"
          aria-expanded={isMobileOpen}
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content Area */}
      <div className={`transition-[padding] duration-200 ${isCollapsed ? 'lg:pl-20' : 'lg:pl-64'} pl-0`}>
        <main className="min-h-screen w-full">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children, publicWhenSignedOut }: DashboardLayoutProps) {
  return (
    <SidebarProvider>
      <DashboardLayoutContent publicWhenSignedOut={publicWhenSignedOut}>{children}</DashboardLayoutContent>
    </SidebarProvider>
  );
}
