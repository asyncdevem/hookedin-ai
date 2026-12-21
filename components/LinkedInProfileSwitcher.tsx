'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ChevronDown, Check, Plus } from 'lucide-react';

interface LinkedInAccount {
  id: string;
  linkedinId: string;
  name: string;
  email: string | null;
  avatar: string | null;
  isPrimary: boolean;
  isActive: boolean;
  accountType: string;
}

export interface LinkedInAccountSummary {
  id: string;
  name: string;
  isPrimary: boolean;
}

interface LinkedInProfileSwitcherProps {
  onAccountChange?: (accountId: string | null) => void;
  /** Called once accounts load, so the parent can show account names. */
  onAccountsLoaded?: (accounts: LinkedInAccountSummary[]) => void;
  currentAccountId?: string | null;
}

function Avatar({ name, src, size = 'w-6 h-6' }: { name: string; src?: string | null; size?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className={`${size} rounded-full object-cover shrink-0`} />;
  }
  return (
    <span className={`${size} rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center justify-center shrink-0`}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

/**
 * Compact filter for choosing which LinkedIn profile's posts to show.
 * Account management (reconnect, remove, primary) lives in Settings → Accounts.
 */
export default function LinkedInProfileSwitcher({ onAccountChange, onAccountsLoaded, currentAccountId }: LinkedInProfileSwitcherProps) {
  const [accounts, setAccounts] = useState<LinkedInAccount[]>([]);
  const [selected, setSelected] = useState<string | null>(currentAccountId || null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [canAddMore, setCanAddMore] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    fetch('/api/user/linkedin-accounts', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const list: LinkedInAccount[] = data.accounts || [];
        setAccounts(list);
        setCanAddMore(!!data.limit?.canAddMore);
        onAccountsLoaded?.(list.map((a) => ({ id: a.id, name: a.name, isPrimary: a.isPrimary })));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    // Load once on mount; the callback identity is irrelevant here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (id: string | null) => {
    setSelected(id);
    setOpen(false);
    onAccountChange?.(id);
  };

  if (loading) {
    return <div className="h-9 w-44 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" aria-hidden />;
  }

  if (accounts.length === 0) {
    return (
      <a
        href="/api/auth/linkedin"
        className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
      >
        <Plus className="w-4 h-4" aria-hidden />
        Connect LinkedIn
      </a>
    );
  }

  const current = accounts.find((a) => a.id === selected);

  return (
    <div ref={rootRef} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex items-center gap-2 h-9 pl-2 pr-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 max-w-[16rem]"
      >
        {current ? (
          <Avatar name={current.name} src={current.avatar} />
        ) : (
          <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-500 flex items-center justify-center shrink-0">
            All
          </span>
        )}
        <span className="truncate">{current ? current.name : 'All profiles'}</span>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <div className="absolute right-0 sm:left-0 sm:right-auto mt-1 w-72 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161f30] shadow-lg z-40 py-1" role="listbox" aria-label="LinkedIn profile">
          <button
            role="option"
            aria-selected={!selected}
            onClick={() => choose(null)}
            className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <span className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-500 flex items-center justify-center shrink-0">All</span>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-medium text-slate-900 dark:text-white">All profiles</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">Every post in your account</span>
            </span>
            {!selected && <Check className="w-4 h-4 text-[#0a66c2]" aria-hidden />}
          </button>
          {accounts.map((a) => (
            <button
              key={a.id}
              role="option"
              aria-selected={selected === a.id}
              onClick={() => choose(a.id)}
              className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Avatar name={a.name} src={a.avatar} size="w-8 h-8" />
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="text-sm font-medium text-slate-900 dark:text-white truncate">{a.name}</span>
                  {a.isPrimary && <span className="text-[11px] text-slate-500">Primary</span>}
                </span>
                {a.email && <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">{a.email}</span>}
              </span>
              {selected === a.id && <Check className="w-4 h-4 text-[#0a66c2]" aria-hidden />}
            </button>
          ))}
          <div className="mt-1 pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between px-3 py-2 text-sm">
            <Link href="/settings?tab=accounts" className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white">
              Manage accounts
            </Link>
            {canAddMore && (
              <a href="/api/auth/linkedin" className="inline-flex items-center gap-1 text-[#0a66c2] font-medium hover:underline">
                <Plus className="w-3.5 h-3.5" aria-hidden />
                Add
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
