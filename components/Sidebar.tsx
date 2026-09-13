'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useSidebar } from '@/contexts/SidebarContext';
import { 
  Sparkles, 
  Calendar, 
  Bot, 
  LayoutDashboard,
  Type,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Zap,
  User,
  X,
  Menu,
  ImageIcon
} from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();
  const { isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen } = useSidebar();
  const [credits, setCredits] = useState<number | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [userAvatar, setUserAvatar] = useState<string>('');
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setCredits(user.creditsRemaining ?? null);
        setUserName(user.name || user.email || 'User');
        setUserAvatar(user.avatar || '');
        setIsAdmin(user.role === 'admin');
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
  }, [pathname]);

  const isActive = (path: string) => {
    if (path === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(path);
  };

  const navItems = [
    {
      href: '/dashboard',
      icon: LayoutDashboard,
      label: 'Dashboard',
      color: 'text-slate-600 dark:text-slate-400',
      activeColor: 'text-[#0a66c2] bg-blue-50 dark:bg-blue-950/40'
    },
    {
      href: '/generate',
      icon: Sparkles,
      label: 'AI Studio',
      color: 'text-purple-600 dark:text-purple-400',
      activeColor: 'text-purple-600 bg-purple-50 dark:bg-purple-950/40'
    },
    {
      href: '/ideas',
      icon: Zap,
      label: 'Ideas',
      color: 'text-yellow-600 dark:text-yellow-400',
      activeColor: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-950/40'
    },
    {
      href: '/schedule',
      icon: Calendar,
      label: 'Calendar',
      color: 'text-amber-600 dark:text-amber-400',
      activeColor: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40'
    },
    {
      href: '/templates',
      icon: ImageIcon,
      label: 'Templates',
      color: 'text-pink-600 dark:text-pink-400',
      activeColor: 'text-pink-600 bg-pink-50 dark:bg-pink-950/40'
    },
    {
      href: '/format',
      icon: Type,
      label: 'Format',
      color: 'text-emerald-600 dark:text-emerald-400',
      activeColor: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40',
      badge: 'Free'
    },
    {
      href: '/mcp',
      icon: Bot,
      label: 'MCP Server',
      color: 'text-blue-600 dark:text-blue-400',
      activeColor: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40'
    }
  ];

  return (
    <>
      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full bg-white dark:bg-[#0b0f17] border-r border-slate-200 dark:border-slate-800
          transition-all duration-300 ease-in-out flex flex-col
          ${isCollapsed ? 'w-20' : 'w-64'}
          ${isMobileOpen ? 'translate-x-0 z-50' : '-translate-x-full'}
          lg:translate-x-0 lg:z-30
        `}
      >
        {/* Sidebar Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800">
          {!isCollapsed && (
            <Link href="/dashboard" className="flex items-center gap-2 group">
              <div className="w-8 h-8 rounded-xl bg-[#0a66c2] flex items-center justify-center text-white font-bold text-sm shadow-sm group-hover:scale-105 transition-transform">
                HI
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Hooked<span className="text-[#0a66c2]">In</span>
                </span>
              </div>
            </Link>
          )}
          
          {isCollapsed && (
            <Link href="/dashboard" className="flex items-center justify-center w-full group">
              <div className="w-8 h-8 rounded-xl bg-[#0a66c2] flex items-center justify-center text-white font-bold text-sm shadow-sm group-hover:scale-105 transition-transform">
                HI
              </div>
            </Link>
          )}
          
          {/* Toggle Button */}
          <button
            onClick={() => {
              // Mobile: close drawer, Desktop: toggle collapse
              if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                setIsMobileOpen(false);
              } else {
                setIsCollapsed(!isCollapsed);
              }
            }}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition-colors flex-shrink-0"
            aria-label="Toggle menu"
          >
            {isCollapsed ? (
              <ChevronRight className="w-5 h-5 hidden lg:block" />
            ) : (
              <ChevronLeft className="w-5 h-5 hidden lg:block" />
            )}
            <X className="w-5 h-5 lg:hidden" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-6 px-3">
          <div className="space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileOpen(false)}
                  className={`
                    flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold transition-all
                    ${active 
                      ? item.activeColor + ' shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }
                    ${isCollapsed ? 'justify-center' : ''}
                  `}
                  title={isCollapsed ? item.label : undefined}
                >
                  <Icon className={`w-5 h-5 flex-shrink-0 ${active ? '' : item.color}`} />
                  {!isCollapsed && (
                    <>
                      <span className="flex-1">{item.label}</span>
                      {item.badge && (
                        <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 uppercase tracking-wide">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Credits Display */}
          {credits !== null && !isCollapsed && (
            <div className="mt-8 mx-1 p-4 rounded-xl bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 border border-amber-200 dark:border-amber-800/40 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="w-4 h-4 text-amber-600 fill-amber-600" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Available Credits</span>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white mb-1">
                {credits}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mb-2">
                1 credit per post generation
              </p>
              {credits < 10 && (
                <Link
                  href="/upgrade"
                  className="block text-center text-xs font-bold text-[#0a66c2] hover:text-[#004182] transition-colors mt-3 py-2 px-3 bg-white dark:bg-slate-900 rounded-lg border border-blue-200 dark:border-blue-800 hover:shadow-sm"
                >
                  Get More Credits →
                </Link>
              )}
            </div>
          )}
        </nav>

        {/* Sidebar Footer - User Profile */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-4">
          {isCollapsed ? (
            <>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="flex items-center justify-center p-2.5 rounded-xl hover:bg-gradient-to-br hover:from-purple-100 hover:to-blue-100 dark:hover:from-purple-950/50 dark:hover:to-blue-950/50 transition-all mb-2 group"
                  title="Admin Panel"
                >
                  <svg className="w-5 h-5 text-purple-600 dark:text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </Link>
              )}
              <Link
                href="/settings"
                className="flex items-center justify-center p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Settings"
              >
                {userAvatar ? (
                  <img
                    src={userAvatar}
                    alt={userName}
                    className="w-9 h-9 rounded-full object-cover ring-2 ring-slate-200 dark:ring-slate-700"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0a66c2] to-blue-700 text-white flex items-center justify-center text-sm font-bold ring-2 ring-slate-200 dark:ring-slate-700">
                    {userName.charAt(0).toUpperCase()}
                  </div>
                )}
              </Link>
            </>
          ) : (
            <div className="space-y-2">
              {isAdmin && (
                <Link
                  href="/admin"
                  className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-gradient-to-br hover:from-purple-50 hover:to-blue-50 dark:hover:from-purple-950/30 dark:hover:to-blue-950/30 transition-all group border border-purple-200 dark:border-purple-800/40"
                >
                  <svg className="w-5 h-5 text-purple-600 dark:text-purple-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-purple-700 dark:text-purple-400">
                      Admin Panel
                    </p>
                    <p className="text-xs text-purple-600 dark:text-purple-500">
                      Manage platform
                    </p>
                  </div>
                </Link>
              )}
              <Link
                href="/settings"
                className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all group"
              >
                {userAvatar ? (
                  <img
                    src={userAvatar}
                    alt={userName}
                    className="w-10 h-10 rounded-full object-cover flex-shrink-0 ring-2 ring-slate-200 dark:ring-slate-700 group-hover:ring-[#0a66c2] transition-all"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0a66c2] to-blue-700 text-white flex items-center justify-center text-sm font-bold flex-shrink-0 ring-2 ring-slate-200 dark:ring-slate-700 group-hover:ring-[#0a66c2] transition-all">
                    {userName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {userName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    View Settings
                  </p>
                </div>
                <Settings className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
              </Link>

              <button
                onClick={() => {
                  localStorage.removeItem('token');
                  localStorage.removeItem('user');
                  window.location.href = '/login';
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Menu Toggle Button - Floating */}
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          console.log('Floating button clicked, opening sidebar');
          setIsMobileOpen(true);
        }}
        className="lg:hidden fixed bottom-6 left-6 z-[60] w-14 h-14 rounded-full bg-[#0a66c2] text-white shadow-xl flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
        aria-label="Open menu"
        style={{ pointerEvents: 'auto' }}
      >
        <Menu className="w-6 h-6" />
      </button>
    </>
  );
}
