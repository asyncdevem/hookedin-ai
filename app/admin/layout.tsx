'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard,
  Users,
  Coins,
  Clock,
  Receipt,
  Tag,
  Ticket,
  Landmark,
  FileText,
  ArrowLeft,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { Loading, cx } from '@/components/ui/primitives';
import { adminFetch } from '@/lib/admin-client';
import { useLocalStorageValue } from '@/lib/use-local-storage';

interface AdminUser {
  name?: string;
  email?: string;
}

const NAV_GROUPS = [
  {
    label: null,
    items: [{ href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true }],
  },
  {
    label: 'Customers',
    items: [
      { href: '/admin/users', label: 'Users', icon: Users },
      { href: '/admin/credits', label: 'Credits', icon: Coins },
      { href: '/admin/trials', label: 'Trials', icon: Clock },
    ],
  },
  {
    label: 'Billing',
    items: [
      { href: '/admin/payments', label: 'Payments', icon: Receipt, badgeKey: 'pending' as const },
      { href: '/admin/pricing', label: 'Pricing', icon: Tag },
      { href: '/admin/coupons', label: 'Coupons', icon: Ticket },
      { href: '/admin/settings', label: 'Payment details', icon: Landmark },
    ],
  },
  {
    label: 'Content',
    items: [{ href: '/admin/blogs', label: 'Blog', icon: FileText }],
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [fetchedUser, setFetchedUser] = useState<(AdminUser & { role?: string }) | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingPayments, setPendingPayments] = useState(0);

  // Read the cached session during render. The server still checks admin
  // rights on every /api/admin request; this only decides what to show.
  const token = useLocalStorageValue('token');
  const storedUserRaw = useLocalStorageValue('user');
  const storedUser = useMemo<(AdminUser & { role?: string }) | null>(() => {
    if (!storedUserRaw) return null;
    try {
      return JSON.parse(storedUserRaw);
    } catch {
      return null;
    }
  }, [storedUserRaw]);
  const user = storedUser?.role ? storedUser : fetchedUser;
  const authorized = user?.role === 'admin';

  useEffect(() => {
    if (token === undefined) return; // not read yet (server render / hydration)
    if (token === null) {
      router.push('/login?returnTo=/admin');
      return;
    }
    if (storedUser?.role) {
      if (storedUser.role !== 'admin') router.push('/dashboard');
      return;
    }
    // No cached role yet: ask the server.
    let cancelled = false;
    fetch('/api/user/profile', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (cancelled) return;
        localStorage.setItem(
          'user',
          JSON.stringify({
            id: data.id,
            email: data.email,
            name: data.name,
            role: data.role,
            avatar: data.avatar,
            subscriptionTier: data.subscriptionTier,
            subscriptionStatus: data.subscriptionStatus,
            creditsRemaining: data.creditsRemaining,
            creditsTotal: data.creditsTotal,
            creditsResetDate: data.creditsResetDate,
            isPaid: data.isPaid,
            hasLinkedInAuth: data.hasLinkedInAuth,
            emailVerified: data.emailVerified,
            onboardingCompleted: data.onboardingCompleted,
          })
        );
        if (data.role !== 'admin') router.push('/dashboard');
        else setFetchedUser(data);
      })
      .catch(() => !cancelled && router.push('/login'));
    return () => {
      cancelled = true;
    };
  }, [token, storedUser, router]);

  // Refresh the pending-payments badge whenever the admin navigates.
  useEffect(() => {
    if (!authorized) return;
    let cancelled = false;
    adminFetch('/api/admin/payment-proofs?summary=1')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.counts) setPendingPayments(data.counts.pending ?? 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authorized, pathname]);

  // Close the mobile drawer on Escape (nav links close it on click).
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  if (!authorized) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17]">
        <Loading label="Checking access…" />
      </div>
    );
  }

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const displayName = user?.name || user?.email || 'Admin';

  const nav = (
    <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Admin">
      {NAV_GROUPS.map((group, i) => (
        <div key={group.label ?? i} className={i > 0 ? 'mt-6' : undefined}>
          {group.label && (
            <div className="px-3 mb-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
              {group.label}
            </div>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href, 'exact' in item ? item.exact : false);
              const badge = 'badgeKey' in item && item.badgeKey === 'pending' ? pendingPayments : 0;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={cx(
                      'flex items-center gap-3 h-9 px-3 rounded-lg text-sm transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2]',
                      active
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                    )}
                  >
                    <Icon className={cx('w-4 h-4 shrink-0', active ? 'text-[#0a66c2]' : '')} aria-hidden />
                    <span className="flex-1">{item.label}</span>
                    {badge > 0 && (
                      <span
                        className="min-w-5 h-5 px-1.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-xs font-medium tabular-nums flex items-center justify-center"
                        aria-label={`${badge} pending`}
                      >
                        {badge}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="border-t border-slate-200 dark:border-slate-800 p-3 space-y-0.5">
      <div className="px-3 py-2">
        <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{displayName}</div>
        {user?.name && user?.email && (
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.email}</div>
        )}
      </div>
      <Link
        href="/dashboard"
        className="flex items-center gap-3 h-9 px-3 rounded-lg text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden />
        Back to app
      </Link>
      <button
        onClick={handleLogout}
        className="w-full flex items-center gap-3 h-9 px-3 rounded-lg text-sm text-slate-600 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-700 dark:hover:text-red-400"
      >
        <LogOut className="w-4 h-4" aria-hidden />
        Sign out
      </button>
    </div>
  );

  const brand = (
    <Link href="/admin" className="flex items-center gap-2">
      <span className="w-7 h-7 rounded-lg bg-[#0a66c2] text-white text-xs font-bold flex items-center justify-center">
        HI
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">HookedIn</span>
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5">
        Admin
      </span>
    </Link>
  );

  return (
    <>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17]">
        {/* Desktop sidebar */}
        <aside className="hidden lg:flex fixed inset-y-0 left-0 w-60 flex-col bg-white dark:bg-[#0f1522] border-r border-slate-200 dark:border-slate-800">
          <div className="h-14 flex items-center px-5 border-b border-slate-200 dark:border-slate-800">{brand}</div>
          {nav}
          {footer}
        </aside>

        {/* Mobile top bar */}
        <header className="lg:hidden sticky top-0 z-40 h-14 flex items-center justify-between px-4 bg-white/95 dark:bg-[#0f1522]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          {brand}
          <button
            onClick={() => setDrawerOpen(true)}
            className="relative p-2 -mr-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
          >
            <Menu className="w-5 h-5" />
            {pendingPayments > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500" aria-hidden />
            )}
          </button>
        </header>

        {/* Mobile drawer */}
        {drawerOpen && (
          <div className="lg:hidden fixed inset-0 z-50">
            <div className="absolute inset-0 bg-slate-900/50" onClick={() => setDrawerOpen(false)} aria-hidden />
            <aside
              className="absolute inset-y-0 left-0 w-72 max-w-[85vw] flex flex-col bg-white dark:bg-[#0f1522] shadow-xl"
              role="dialog"
              aria-modal="true"
              aria-label="Admin menu"
            >
              <div className="h-14 flex items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800">
                {brand}
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 -mr-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {nav}
              {footer}
            </aside>
          </div>
        )}

        <main className="lg:pl-60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">{children}</div>
        </main>
      </div>
    </>
  );
}
