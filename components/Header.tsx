'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { useLocalStorageValue } from '@/lib/use-local-storage';

const NAV = [
  { href: '/format', label: 'Formatter', badge: 'Free' },
  { href: '/generate', label: 'AI Studio' },
  { href: '/mcp', label: 'MCP' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/blog', label: 'Blog' },
];

/**
 * Public site header.
 * Desktop: floating "island" layout (logo pill + nav pill with the CTA inside).
 * Mobile: a regular top bar with a menu.
 */
export default function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isAuthenticated = !!useLocalStorageValue('token');
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setMobileMenuOpen(false);
    router.push('/login');
  };

  const isActive = (href: string) => !href.includes('#') && (pathname === href || pathname.startsWith(`${href}/`));

  // 95% opaque glass once the page scrolls, so text stays readable over content.
  const glass = isScrolled
    ? 'bg-white/95 dark:bg-[#0b0f17]/95 border-slate-200 dark:border-slate-800 shadow-md'
    : 'bg-white/80 dark:bg-[#0b0f17]/80 border-slate-200/70 dark:border-slate-800/70 shadow-sm';

  const logo = (
    <Link href="/" className="flex items-center gap-2.5 group" aria-label="HookedIn home">
      <Image src="/assets/logo.png" alt="HookedIn logo" width={40} height={40} className="w-10 h-10 rounded-xl object-cover group-hover:scale-105 transition-transform" priority />
      <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
        Hooked<span className="text-[#0a66c2]">In</span>
      </span>
    </Link>
  );

  return (
    <header>
      {/* Desktop island */}
      <div className="hidden md:flex fixed top-4 left-1/2 -translate-x-1/2 z-50 items-center gap-3 transition-all duration-200">
        <div className={`h-14 px-4 flex items-center rounded-full border backdrop-blur-md transition-all ${glass}`}>{logo}</div>
        <nav className={`h-14 pl-2 pr-2 flex items-center gap-1 rounded-full border backdrop-blur-md transition-all ${glass}`} aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full text-sm font-medium transition-colors ${
                isActive(item.href)
                  ? 'bg-blue-50 text-[#0a66c2] dark:bg-blue-950/50 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
              {item.badge && (
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  {item.badge}
                </span>
              )}
            </Link>
          ))}
          <span className="w-px h-6 mx-1 bg-slate-200 dark:bg-slate-700" aria-hidden />
          {isAuthenticated ? (
            <>
              <button onClick={handleLogout} className="h-10 px-3.5 rounded-full text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Sign out
              </button>
              <Link href="/dashboard" className="h-10 px-4 inline-flex items-center rounded-full text-sm font-medium bg-[#0a66c2] text-white hover:bg-[#004182] transition-colors">
                Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="h-10 px-3.5 inline-flex items-center rounded-full text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Log in
              </Link>
              <Link href="/signup" className="h-10 px-4 inline-flex items-center rounded-full text-sm font-medium bg-[#0a66c2] text-white hover:bg-[#004182] transition-colors">
                Start free
              </Link>
            </>
          )}
        </nav>
      </div>

      {/* Mobile bar */}
      <div className={`md:hidden fixed top-0 inset-x-0 z-50 border-b backdrop-blur-md ${glass.replace('shadow-md', '').replace('shadow-sm', '')}`}>
        <div className="h-16 px-4 flex items-center justify-between">
          {logo}
          <button
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="w-10 h-10 flex items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
        {mobileMenuOpen && (
          <nav className="mx-3 mb-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b0f17] p-2 shadow-lg" aria-label="Main">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between h-11 px-3 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {item.label}
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                    {item.badge}
                  </span>
                )}
              </Link>
            ))}
            <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2">
              {isAuthenticated ? (
                <>
                  <button onClick={handleLogout} className="h-11 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                    Sign out
                  </button>
                  <Link href="/dashboard" className="h-11 rounded-xl text-sm font-medium bg-[#0a66c2] text-white flex items-center justify-center">
                    Dashboard
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/login" className="h-11 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center">
                    Log in
                  </Link>
                  <Link href="/signup" className="h-11 rounded-xl text-sm font-medium bg-[#0a66c2] text-white flex items-center justify-center">
                    Start free
                  </Link>
                </>
              )}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
