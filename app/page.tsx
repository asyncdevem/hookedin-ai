import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getCurrentPricing } from '@/lib/dynamic-pricing';
import PricingSelector from '@/components/PricingSelector';

const serif = { fontFamily: 'Georgia, "Times New Roman", serif' };

const FEATURES = [
  {
    title: 'Write in your voice',
    body: 'Tell HookedIn what you do and who you write for. Every post starts from that, not from a generic template.',
  },
  {
    title: 'Formatting that survives LinkedIn',
    body: 'Bold, italics and lists that stay intact when you paste them into LinkedIn. Included free on every plan.',
  },
  {
    title: 'Schedule or publish from one place',
    body: 'Save drafts, put posts on a calendar and publish to any of your connected LinkedIn profiles.',
  },
  {
    title: 'Works inside your AI tools',
    body: 'Connect Claude Desktop, Cursor or Windsurf over MCP and draft, schedule and publish without leaving them.',
  },
];

const STEPS = [
  ['Describe the post', 'A topic, a story you want to tell, or rough notes.'],
  ['Edit the draft', 'Adjust the wording, format it, and add an image if you want one.'],
  ['Publish or schedule', 'Post now or pick a time. HookedIn publishes it for you.'],
];

export default async function Home() {
  const pricingPlans = await getCurrentPricing();

  return (
    <>
      <Header />

      <main className="bg-white dark:bg-[#0b0f17] text-slate-900 dark:text-slate-100">
        {/* Hero */}
        <section className="pt-32 md:pt-40 pb-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6">
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.1] text-slate-900 dark:text-white" style={serif}>
              LinkedIn posts that sound like you, written in minutes.
            </h1>
            <p className="mt-5 text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              HookedIn drafts posts from your topics and your profile, formats them for the feed and publishes or schedules them to LinkedIn.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg text-sm font-medium bg-[#0a66c2] hover:bg-[#004182] text-white transition-colors"
              >
                Start free
                <ArrowRight className="w-4 h-4" aria-hidden />
              </Link>
              <Link
                href="/format"
                className="inline-flex items-center justify-center h-12 px-6 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Try the free formatter
              </Link>
            </div>
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">10 free AI posts. No card needed. The formatter is always free.</p>
          </div>

          {/* Product illustration: a sample draft, not real engagement data */}
          <figure className="lg:col-span-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-5 sm:p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <span className="w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center text-sm font-semibold">
                  SR
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">Sam Rivera</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Head of Customer Success</div>
                </div>
                <span className="ml-auto px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">Draft</span>
              </div>
              <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed space-y-3 linkedin-text">
                <p className="font-semibold text-slate-900 dark:text-white">The best renewal call I ever had lasted four minutes.</p>
                <p>The customer had already decided. Everything they needed to hear, we had said in the six months before.</p>
                <p>What made the difference:</p>
                <p>
                  • A short note every month on what we fixed for them
                  <br />• Bad news shared before they found it
                  <br />• One name to call, every time
                </p>
                <p>Renewals are decided long before the renewal call.</p>
              </div>
            </div>
            <figcaption className="mt-3 text-xs text-slate-500 dark:text-slate-400">An example draft from the topic “why renewals are won early”.</figcaption>
          </figure>
        </section>

        {/* Features */}
        <section id="features" className="py-20 px-4 sm:px-6 lg:px-8 border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white max-w-xl" style={serif}>
              Less time writing. More time on the work you write about.
            </h2>
            <dl className="mt-12 grid sm:grid-cols-2 gap-x-12 gap-y-10">
              {FEATURES.map((f) => (
                <div key={f.title} className="border-l-2 border-[#0a66c2] pl-5">
                  <dt className="text-base font-semibold text-slate-900 dark:text-white">{f.title}</dt>
                  <dd className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{f.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* How it works */}
        <section className="py-20 px-4 sm:px-6 lg:px-8 border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-6xl mx-auto grid lg:grid-cols-3 gap-10">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white" style={serif}>
              How it works
            </h2>
            <ol className="lg:col-span-2 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {STEPS.map(([title, body]) => (
                <li key={title} className="py-5 grid sm:grid-cols-3 gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">{title}</span>
                  <span className="sm:col-span-2 text-sm text-slate-600 dark:text-slate-400">{body}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="py-20 px-4 sm:px-6 lg:px-8 border-t border-slate-200 dark:border-slate-800 scroll-mt-24">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white" style={serif}>
              Pricing
            </h2>
            <p className="mt-2 mb-10 text-sm text-slate-600 dark:text-slate-400">
              Simple monthly or yearly plans with 2 months free on yearly billing. Every plan includes MCP access, scheduling, AI generation, and the mobile companion app.
            </p>
            <PricingSelector plans={pricingPlans} ctaText="Get started" ctaHref="/signup" />
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
