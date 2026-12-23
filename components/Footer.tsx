import Link from 'next/link';
import Image from 'next/image';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/format', label: 'Formatter' },
      { href: '/generate', label: 'AI Studio' },
      { href: '/mcp', label: 'MCP server' },
      { href: '/#pricing', label: 'Pricing' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About' },
      { href: '/blog', label: 'Blog' },
      { href: '/contact', label: 'Contact' },
      { href: 'https://github.com/madnansultandotme/hookedin', label: 'Source code' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/privacy', label: 'Privacy policy' },
      { href: '/terms', label: 'Terms of service' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="bg-white dark:bg-[#0b0f17] border-t border-slate-200 dark:border-slate-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
          <div className="col-span-2">
            <Link href="/" className="inline-flex items-center gap-2" aria-label="HookedIn home">
              <Image src="/assets/logo.png" alt="HookedIn logo" width={32} height={32} className="w-8 h-8 rounded-lg object-cover" />
              <span className="text-base font-bold text-slate-900 dark:text-white">
                Hooked<span className="text-[#0a66c2]">In</span>
              </span>
            </Link>
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400 max-w-xs">
              Write, format and schedule LinkedIn posts in your own voice.
            </p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{col.title}</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-slate-600 dark:text-slate-400 hover:text-[#0a66c2]">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p>© {new Date().getFullYear()} HookedIn</p>
          <p>Not affiliated with LinkedIn Corporation.</p>
        </div>
      </div>
    </footer>
  );
}
