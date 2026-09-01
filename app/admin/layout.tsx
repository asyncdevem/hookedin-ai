'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<{ name?: string; email?: string; isPlatformAdmin?: boolean } | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (!token || !storedUser) {
      router.push('/login');
      return;
    }

    try {
      const userData = JSON.parse(storedUser);
      if (userData.role !== 'admin') {
        router.push('/dashboard');
        return;
      }
      setUser(userData);
      setAuthorized(true);
      
      // Check if user is platform admin (info.adnansultan@gmail.com)
      const platformAdminCheck = userData.email?.toLowerCase() === 'info.adnansultan@gmail.com';
      setIsPlatformAdmin(platformAdminCheck);
    } catch {
      router.push('/login');
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  if (!authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-900">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-zinc-600 dark:text-zinc-400">Loading admin panel...</p>
        </div>
      </div>
    );
  }

  const navLinks = [
    { href: '/admin', label: 'Dashboard', exact: true },
    { href: '/admin/users', label: 'Users' },
    { href: '/admin/blogs', label: 'Blogs' },
    { href: '/admin/payments', label: 'Payments' },
    { href: '/admin/pricing', label: 'Pricing' },
    { href: '/admin/coupons', label: 'Coupons' },
    { href: '/admin/trials', label: 'Trials' },
    { href: '/admin/credits', label: 'Credits' },
    { href: '/admin/settings', label: 'Settings' },
  ];

  // Platform Admin exclusive links
  const platformAdminLinks = [
    { href: '/platform-admin', label: '🔐 Platform Admin', exact: true },
    { href: '/platform-admin/subscriptions', label: 'Subscriptions' },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-900">
      {/* Top Header Bar */}
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between h-16">
            {/* Logo / Brand */}
            <div className="flex items-center gap-3">
              <Link href="/admin" className="text-xl font-bold text-zinc-900 dark:text-white hover:opacity-80 transition-opacity">
                Admin Panel
              </Link>
            </div>

            {/* Center Navigation */}
            <nav className="hidden lg:flex items-center gap-1">
              {navLinks.map((link) => {
                const isActive = link.exact 
                  ? pathname === link.href 
                  : pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                      isActive
                        ? 'bg-zinc-100 dark:bg-zinc-700 text-zinc-900 dark:text-white font-medium'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-700/50'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
              
              {/* Platform Admin Section - Only visible to platform admin */}
              {isPlatformAdmin && (
                <>
                  <div className="h-6 w-px bg-zinc-300 dark:bg-zinc-600 mx-2" />
                  {platformAdminLinks.map((link) => {
                    const isActive = link.exact 
                      ? pathname === link.href 
                      : pathname.startsWith(link.href);
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                          isActive
                            ? 'bg-blue-100 dark:bg-blue-900 text-blue-900 dark:text-blue-100 font-medium'
                            : 'text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30'
                        }`}
                      >
                        {link.label}
                      </Link>
                    );
                  })}
                </>
              )}
            </nav>

            {/* Right Side */}
            <div className="flex items-center gap-4">
              <span className="text-sm text-zinc-600 dark:text-zinc-400 hidden sm:block">
                {user?.name || user?.email || 'Admin'}
              </span>
              <Link
                href="/dashboard"
                className="text-sm text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
              >
                User View
              </Link>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 text-sm border border-zinc-300 dark:border-zinc-600 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {children}
      </main>
    </div>
  );
}
