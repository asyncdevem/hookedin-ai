'use client';

import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import { buttonClass } from '@/components/ui/primitives';

// Layouts the image generator can choose from. The generator picks one from
// the post text; this page shows what each looks like.
const templates = [
  {
    id: 'bold_statement',
    name: 'Bold statement',
    bestFor: 'Announcements and one key message',
    sample: 'Build systems, not just features',
    tone: 'bg-[#0a66c2] text-white',
  },
  {
    id: 'minimal_quote',
    name: 'Minimal quote',
    bestFor: 'A quote or a single strong line',
    sample: '“Done is better than perfect.”',
    tone: 'bg-white text-slate-900 border border-slate-200',
  },
  {
    id: 'problem_solution',
    name: 'Problem and solution',
    bestFor: 'Before and after, fixes, transformations',
    sample: 'Problem → Solution',
    tone: 'bg-slate-900 text-white',
  },
  {
    id: 'numbered_tips',
    name: 'Numbered tips',
    bestFor: 'Three to five tips or steps',
    sample: '5 ways to run shorter meetings',
    tone: 'bg-amber-100 text-amber-950',
  },
  {
    id: 'checklist',
    name: 'Checklist',
    bestFor: 'Requirements and to-do lists',
    sample: 'Launch checklist',
    tone: 'bg-emerald-100 text-emerald-950',
  },
  {
    id: 'framework',
    name: 'Framework',
    bestFor: 'Models, acronyms and concepts',
    sample: 'The SMART goals framework',
    tone: 'bg-blue-50 text-[#0a66c2]',
  },
  {
    id: 'comparison',
    name: 'Comparison',
    bestFor: 'Myth vs fact, then vs now',
    sample: 'Myth vs reality',
    tone: 'bg-rose-100 text-rose-950',
  },
];

export default function TemplatesPage() {
  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Image styles</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
                When you add an image to a post from the dashboard, HookedIn picks one of these layouts based on the post text.
              </p>
            </div>
            <div className="flex gap-2">
              <Link href="/media" className={buttonClass('secondary')}>
                Media library
              </Link>
              <Link href="/dashboard" className={buttonClass('primary')}>
                Add an image to a post
              </Link>
            </div>
          </div>

          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map((t) => (
              <li key={t.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] overflow-hidden">
                <div className={`aspect-[2/1] flex items-center justify-center p-6 text-center ${t.tone}`}>
                  <span className="text-lg font-semibold leading-snug" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
                    {t.sample}
                  </span>
                </div>
                <div className="p-4">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{t.name}</h2>
                  <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{t.bestFor}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </DashboardLayout>
  );
}
