'use client';

import { useEffect, useState } from 'react';
import type { TocHeading } from '@/lib/blog/content';

export default function TableOfContents({ headings }: { headings: TocHeading[] }) {
  const [activeId, setActiveId] = useState<string | null>(headings[0]?.id ?? null);

  useEffect(() => {
    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => element !== null);
    if (elements.length === 0) return;

    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        // Highest heading in the reading zone wins; otherwise keep the last one scrolled past.
        const current = elements.find((element) => visible.has(element.id));
        if (current) {
          setActiveId(current.id);
          return;
        }
        const passed = elements.filter((element) => element.getBoundingClientRect().top < 120);
        if (passed.length) setActiveId(passed[passed.length - 1].id);
      },
      { rootMargin: '-96px 0px -60% 0px', threshold: [0, 1] }
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [headings]);

  const jump = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', `#${id}`);
    setActiveId(id);
  };

  return (
    <nav aria-label="Table of contents" className="text-sm">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
        On this page
      </p>
      <ul className="space-y-1 border-l border-zinc-200 dark:border-zinc-800">
        {headings.map((heading) => {
          const active = heading.id === activeId;
          return (
            <li key={heading.id}>
              <a
                href={`#${heading.id}`}
                onClick={(event) => jump(event, heading.id)}
                aria-current={active ? 'location' : undefined}
                className={`-ml-px block border-l py-1 leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a66c2] ${
                  heading.depth === 3 ? 'pl-7' : 'pl-4'
                } ${
                  active
                    ? 'border-[#0a66c2] font-medium text-zinc-900 dark:border-[#3b82f6] dark:text-white'
                    : 'border-transparent text-zinc-500 hover:border-zinc-400 hover:text-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-zinc-200'
                }`}
              >
                {heading.text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
