'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';

export default function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isPaidUser, setIsPaidUser] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    // Check authentication status
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (token && userStr) {
      setIsAuthenticated(true);
      try {
        const user = JSON.parse(userStr);
        setIsPaidUser(user.isPaid || user.subscriptionTier !== 'free');
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
  }, []);

  const isActive = (path: string) => pathname === path;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? 'bg-white/95 dark:bg-[#252540]/95 backdrop-blur-md shadow-lg'
          : 'bg-transparent'
      }`}
    >
      <nav className="max-w-7xl mx-auto px-6 py-4">
        <div className="flex justify-between items-center">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <Image
              src="/assets/logo.svg"
              alt="HookedIn Logo"
              width={40}
              height={40}
              className="transform group-hover:scale-105 transition-transform"
            />
            <span className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
              HookedIn
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            <Link
              href="/#features"
              className={`text-sm font-medium transition-colors ${
                isActive('/#features')
                  ? 'text-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF]'
              }`}
            >
              Features
            </Link>
            <Link
              href="/format"
              className={`text-sm font-medium transition-colors flex items-center gap-1 ${
                isActive('/format')
                  ? 'text-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF]'
              }`}
            >
              Format
              <span className="px-1.5 py-0.5 bg-green-500 text-white text-xs rounded font-bold">FREE</span>
            </Link>
            {isAuthenticated && (
              <Link
                href="/generate"
                className={`text-sm font-medium transition-colors flex items-center gap-1 ${
                  isActive('/generate')
                    ? 'text-[#22AEAF]'
                    : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF]'
                }`}
              >
                Generate
                {!isPaidUser && <span className="px-1.5 py-0.5 bg-[#22AEAF] text-white text-xs rounded font-bold">PRO</span>}
              </Link>
            )}
            <Link
              href="/#pricing"
              className={`text-sm font-medium transition-colors ${
                isActive('/#pricing')
                  ? 'text-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF]'
              }`}
            >
              Pricing
            </Link>
            <Link
              href="/blog"
              className={`text-sm font-medium transition-colors ${
                isActive('/blog')
                  ? 'text-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF]'
              }`}
            >
              Blog
            </Link>
          </div>

          {/* CTA Buttons */}
          <div className="hidden md:flex items-center gap-4">
            {isAuthenticated ? (
              <>
                {isPaidUser ? (
                  <>
                    <span className="px-3 py-1 bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white text-xs rounded-full font-bold">
                      PRO
                    </span>
                    <Link
                      href="/dashboard"
                      className="px-4 py-2 text-sm font-medium text-[#2B2B6F] dark:text-white hover:text-[#22AEAF] transition-colors"
                    >
                      Dashboard
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/dashboard"
                      className="px-4 py-2 text-sm font-medium text-[#2B2B6F] dark:text-white hover:text-[#22AEAF] transition-colors"
                    >
                      Dashboard
                    </Link>
                    <Link
                      href="/upgrade"
                      className="px-6 py-2 text-sm font-medium bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white rounded-lg hover:shadow-lg transition-all"
                    >
                      Upgrade to Pro
                    </Link>
                  </>
                )}
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm font-medium text-[#2B2B6F] dark:text-white hover:text-[#22AEAF] transition-colors"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  className="px-6 py-2 text-sm font-medium bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                >
                  Get Started Free
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-[#2B2B6F] dark:text-white"
            aria-label="Toggle menu"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              {mobileMenuOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-4 pb-4 space-y-4 border-t border-[#74739E]/20 pt-4">
            <Link
              href="/#features"
              className="block text-sm font-medium text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors"
              onClick={() => setMobileMenuOpen(false)}
            >
              Features
            </Link>
            <Link
              href="/format"
              className="block text-sm font-medium text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors flex items-center gap-2"
              onClick={() => setMobileMenuOpen(false)}
            >
              Format
              <span className="px-1.5 py-0.5 bg-green-500 text-white text-xs rounded font-bold">FREE</span>
            </Link>
            {isAuthenticated && (
              <Link
                href="/generate"
                className="block text-sm font-medium text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors flex items-center gap-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Generate
                {!isPaidUser && <span className="px-1.5 py-0.5 bg-[#22AEAF] text-white text-xs rounded font-bold">PRO</span>}
              </Link>
            )}
            <Link
              href="/#pricing"
              className="block text-sm font-medium text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors"
              onClick={() => setMobileMenuOpen(false)}
            >
              Pricing
            </Link>
            <Link
              href="/blog"
              className="block text-sm font-medium text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors"
              onClick={() => setMobileMenuOpen(false)}
            >
              Blog
            </Link>
            <div className="flex flex-col gap-2 pt-4">
              {isAuthenticated ? (
                <>
                  {isPaidUser ? (
                    <Link
                      href="/dashboard"
                      className="px-4 py-2 text-sm font-medium text-center bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Dashboard
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/dashboard"
                        className="px-4 py-2 text-sm font-medium text-center text-[#2B2B6F] dark:text-white border border-[#74739E]/30 rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        Dashboard
                      </Link>
                      <Link
                        href="/upgrade"
                        className="px-4 py-2 text-sm font-medium text-center bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white rounded-lg hover:shadow-lg transition-all"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        Upgrade to Pro
                      </Link>
                    </>
                  )}
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="px-4 py-2 text-sm font-medium text-center text-[#2B2B6F] dark:text-white border border-[#74739E]/30 rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    className="px-4 py-2 text-sm font-medium text-center bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Get Started Free
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
