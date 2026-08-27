import Link from 'next/link';
import Image from 'next/image';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white dark:bg-[#0b0f17] border-t border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
          {/* Brand */}
          <div className="col-span-2">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg relative overflow-hidden flex-shrink-0">
                <Image
                  src="/assets/logo.svg"
                  alt="HookedIn Logo"
                  width={28}
                  height={28}
                  className="object-contain"
                />
              </div>
              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                Hooked<span className="text-[#0a66c2]">In</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed mb-4">
              AI & MCP-powered LinkedIn content operating system and post formatter. Built for founders, creators, and professionals.
            </p>
          </div>

          {/* Product */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">Product</h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/format" className="hover:text-[#0a66c2] transition-colors">
                  Post Formatter
                </Link>
              </li>
              <li>
                <Link href="/generate" className="hover:text-[#0a66c2] transition-colors">
                  AI Creator Studio
                </Link>
              </li>
              <li>
                <Link href="/mcp" className="hover:text-[#0a66c2] transition-colors font-medium text-[#0a66c2]">
                  MCP Server Integration
                </Link>
              </li>
              <li>
                <Link href="/#pricing" className="hover:text-[#0a66c2] transition-colors">
                  Pricing Plans
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-[#0a66c2] transition-colors">
                  Start Free Trial
                </Link>
              </li>
            </ul>
          </div>

          {/* Resources */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">Resources</h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/mcp" className="hover:text-[#0a66c2] transition-colors">
                  MCP Protocol Docs
                </Link>
              </li>
              <li>
                <Link href="/blog" className="hover:text-[#0a66c2] transition-colors">
                  Creator Blog
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-[#0a66c2] transition-colors">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/settings" className="hover:text-[#0a66c2] transition-colors">
                  AI Preferences
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">Legal</h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/privacy" className="hover:text-[#0a66c2] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#0a66c2] transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#0a66c2] transition-colors">
                  Contact Support
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-slate-400">
          <p>© {currentYear} HookedIn. Model Context Protocol (MCP) Enabled.</p>
          <p>Not affiliated with LinkedIn Corporation.</p>
        </div>
      </div>
    </footer>
  );
}
