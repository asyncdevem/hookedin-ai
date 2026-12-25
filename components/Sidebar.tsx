'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useSidebar } from '@/contexts/SidebarContext';
import {
  PenSquare,
  Calendar,
  Bot,
  LayoutDashboard,
  Type,
  LogOut,
  ChevronsLeft,
  ChevronsRight,
  Lightbulb,
  X,
  Image as ImageIcon,
  ShieldCheck,
} from 'lucide-react';

const TIER_LABELS: Record<string, string> = {
  free: 'Free',
  pro: 'Pro',
  business: 'Business',
};

const NAV_ITEMS = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/generate', icon: PenSquare, label: 'AI Studio' },
  { href: '/ideas', icon: Lightbulb, label: 'Ideas' },
  { href: '/schedule', icon: Calendar, label: 'Calendar' },
  { href: '/media', icon: ImageIcon, label: 'Media' },
  { href: '/format', icon: Type, label: 'Format', badge: 'Free' },
  { href: '/mcp', icon: Bot, label: 'MCP Server' },
];

function subscribeToStorage(onChange: () => void) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

interface StoredUser {
  name: string;
  avatar: string;
  aiUsed: number | null;
  aiLimit: number | null;
  tier: string;
  isAdmin: boolean;
}

export function BrandMark({ showName = true }: { showName?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/logo.png"
        alt="HookedIn logo"
        className="w-8 h-8 rounded-lg object-cover shrink-0"
      />
      {showName && (
        <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          Hooked<span className="text-[#0a66c2]">In</span>
        </span>
      )}
    </span>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen } = useSidebar();
  // Read cached user on render and storage events so monthly usage stays fresh.
  const userStr = useSyncExternalStore(
    subscribeToStorage,
    () => localStorage.getItem('user'),
    () => null
  );
  const user = useMemo<StoredUser | null>(() => {
    if (!userStr) return null;
    try {
      const u = JSON.parse(userStr);
      const rawTier = String(u.subscriptionTier || 'free').toLowerCase();
      const tier =
        rawTier === 'business' || rawTier === 'team' || rawTier === 'enterprise'
          ? 'business'
          : rawTier === 'pro' || rawTier === 'starter' || rawTier === 'byok'
            ? 'pro'
            : 'free';
      return {
        name: u.name || u.email || 'Account',
        avatar: u.avatar || '',
        aiUsed: typeof u.usage?.aiGenerations?.used === 'number' ? u.usage.aiGenerations.used : null,
        aiLimit: typeof u.usage?.aiGenerations?.limit === 'number' ? u.usage.aiGenerations.limit : null,
        tier,
        isAdmin: u.role === 'admin',
      };
    } catch {
      return null;
    }
  }, [userStr]);

  // Close the mobile drawer on Escape.
  useEffect(() => {
    if (!isMobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsMobileOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isMobileOpen, setIsMobileOpen]);

  const isActive = (path: string) =>
    path === '/dashboard' ? pathname === '/dashboard' : pathname === path || pathname.startsWith(`${path}/`);

  // The drawer is always expanded on mobile; collapsing only applies on desktop.
  const collapsed = isCollapsed && !isMobileOpen;
  const close = () => setIsMobileOpen(false);
  const tierLabel = user ? TIER_LABELS[user.tier] ?? 'Free' : '';
  const hasUsage = user?.aiUsed !== null && user?.aiUsed !== undefined && user?.aiLimit !== null && user?.aiLimit !== undefined;
  const nearLimit = hasUsage && user!.aiLimit! > 0 && user!.aiUsed! >= Math.ceil(user!.aiLimit! * 0.8);

  const signOut = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
  };

  const itemClass = (active: boolean) =>
    [
      'flex items-center gap-3 h-10 px-3 rounded-lg text-sm transition-colors',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a66c2]',
      collapsed ? 'justify-center px-0' : '',
      active
        ? 'bg-blue-50 dark:bg-blue-950/40 text-[#0a66c2] dark:text-blue-300 font-medium'
        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white',
    ].join(' ');

  return (
    <>
      {isMobileOpen && <div className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden" onClick={close} aria-hidden />}

      <aside
        className={[
          'fixed top-0 left-0 h-full flex flex-col bg-white dark:bg-[#0b0f17] border-r border-slate-200 dark:border-slate-800',
          'transition-[width,transform] duration-200 ease-out',
          collapsed ? 'w-20' : 'w-64',
          isMobileOpen ? 'translate-x-0 z-50 shadow-xl' : '-translate-x-full',
          'lg:translate-x-0 lg:z-30 lg:shadow-none',
        ].join(' ')}
        aria-label="Main navigation"
      >
        <div className={`h-16 flex items-center border-b border-slate-200 dark:border-slate-800 ${collapsed ? 'justify-center' : 'justify-between px-4'}`}>
          <Link href="/dashboard" onClick={close} aria-label="HookedIn dashboard">
            <BrandMark showName={!collapsed} />
          </Link>
          {!collapsed && (
            <button
              onClick={close}
              className="lg:hidden p-2 -mr-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={close}
                    aria-current={active ? 'page' : undefined}
                    className={itemClass(active)}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden />
                    {!collapsed && (
                      <>
                        <span className="flex-1">{item.label}</span>
                        {item.badge && (
                          <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {user && !collapsed && (
            <div className="mt-6 mx-1 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">AI generations</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{tierLabel} plan</span>
              </div>
              <div className="mt-1 text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                {hasUsage ? `${user.aiUsed} of ${user.aiLimit}` : '—'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {hasUsage ? 'used this month' : 'Resets monthly (UTC)'}
              </p>
              {(nearLimit || user.tier === 'free') && (
                <Link
                  href="/upgrade"
                  onClick={close}
                  className="mt-3 flex items-center justify-center h-8 rounded-lg bg-[#0a66c2] hover:bg-[#004182] text-white text-xs font-medium"
                >
                  {user.tier === 'business' ? 'Manage plan' : 'Upgrade plan'}
                </Link>
              )}
            </div>
          )}
        </nav>

        <div className="border-t border-slate-200 dark:border-slate-800 p-3 space-y-1">
          {user?.isAdmin && (
            <Link href="/admin" onClick={close} className={itemClass(false)} title={collapsed ? 'Admin panel' : undefined}>
              <ShieldCheck className="w-[18px] h-[18px] shrink-0" aria-hidden />
              {!collapsed && <span>Admin panel</span>}
            </Link>
          )}

          <Link
            href="/settings"
            onClick={close}
            className={`${itemClass(isActive('/settings'))} h-auto py-2`}
            title={collapsed ? 'Settings' : undefined}
          >
            {user?.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.avatar} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
            ) : (
              <span className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center text-sm font-semibold shrink-0">
                {(user?.name ?? 'A').charAt(0).toUpperCase()}
              </span>
            )}
            {!collapsed && (
              <span className="flex-1 min-w-0">
                <span className="block truncate font-medium text-slate-900 dark:text-white">{user?.name ?? 'Account'}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">Settings</span>
              </span>
            )}
          </Link>

          <button
            onClick={signOut}
            className={`${itemClass(false)} w-full hover:!text-red-600 dark:hover:!text-red-400`}
            title={collapsed ? 'Sign out' : undefined}
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" aria-hidden />
            {!collapsed && <span>Sign out</span>}
          </button>

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className={`hidden lg:flex ${itemClass(false)} w-full`}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : undefined}
          >
            {isCollapsed ? (
              <ChevronsRight className="w-[18px] h-[18px] shrink-0" aria-hidden />
            ) : (
              <>
                <ChevronsLeft className="w-[18px] h-[18px] shrink-0" aria-hidden />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
