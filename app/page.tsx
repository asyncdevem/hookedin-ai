import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { Sparkles, Layout, Zap, ArrowRight, Check, ShieldCheck, ThumbsUp, Heart, MessageSquare, Repeat, Send, CheckCircle2 } from 'lucide-react';
import { getCurrentPricing } from '@/lib/dynamic-pricing';
import PricingSelector from '@/components/PricingSelector';

export default async function Home() {
  const pricingPlans = await getCurrentPricing();

  return (
    <>
      <Header />
      
      <main className="min-h-screen bg-white dark:bg-[#0b0f17] text-slate-900 dark:text-slate-100">
        {/* Hero Section */}
        <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 text-[#0a66c2] text-xs font-semibold tracking-wide">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Content Studio for LinkedIn Professionals</span>
              </div>
              <Link href="/mcp" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:border-[#0a66c2] transition-colors">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>MCP Powered</span>
              </Link>
            </div>

            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15] mb-6">
              Generate LinkedIn posts that{' '}
              <span className="text-[#0a66c2]">
                stop the scroll.
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-300 mb-8 leading-relaxed max-w-2xl mx-auto font-normal">
              Turn your thoughts into high-engagement LinkedIn posts in seconds. Optimized formatting, proven hooks, direct personal publishing, and native <strong>MCP agent support</strong>.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
              <Link
                href="/signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold bg-[#0a66c2] hover:bg-[#004182] text-white rounded-xl shadow-xs transition-colors"
              >
                <span>Start Writing for Free</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/mcp"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                <span>Connect via MCP</span>
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5 font-medium">
                <Check className="w-4 h-4 text-emerald-600" />
                10 Free Generation Credits
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <Check className="w-4 h-4 text-emerald-600" />
                No Credit Card Required
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <Check className="w-4 h-4 text-emerald-600" />
                100% Free Formatter Tool
              </span>
            </div>
          </div>

          {/* Authentic LinkedIn Post Mockup Preview */}
          <div className="max-w-3xl mx-auto">
            <div className="bg-white dark:bg-[#161f30] rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center font-bold text-base">
                    AM
                  </div>
                  <div>
                    <div className="flex items-center gap-1">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">Alex Morgan</span>
                      <span className="text-xs text-slate-400">• 1st</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Founder & CEO | Building B2B SaaS</p>
                    <p className="text-[11px] text-slate-400">1h • 🌐 Public</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#0a66c2] bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 rounded-full border border-blue-200/60 dark:border-blue-900">
                  HookedIn AI Generated
                </span>
              </div>

              {/* Content Body */}
              <div className="text-sm text-slate-800 dark:text-slate-200 space-y-3 leading-relaxed py-2 linkedin-text">
                <p className="font-bold text-slate-900 dark:text-white">
                  90% of LinkedIn creators quit after 30 days. Here is the framework that made me stay (and reach 1M views):
                </p>
                <p>
                  Most people treat LinkedIn like an online resume. High-growth creators treat it like a media publication.
                </p>
                <p>
                  Here are the 3 non-negotiables for high reach:
                </p>
                <p>
                  1. <strong>The First 2 Lines</strong> — If your hook doesn&apos;t build intense curiosity, no one clicks &apos;see more&apos;.<br />
                  2. <strong>Scannable Structure</strong> — Short 1-2 sentence paragraphs with clear line spacing.<br />
                  3. <strong>Clear Takeaway</strong> — End with an actionable conclusion that triggers meaningful discussion.
                </p>
                <p className="text-[#0a66c2] font-medium pt-1">
                  #LinkedInGrowth #PersonalBranding #ContentStrategy
                </p>
              </div>

              {/* Reaction Counter */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1">
                  <span className="p-1 rounded-full bg-[#0a66c2] text-white text-[10px]"><ThumbsUp className="w-2.5 h-2.5" /></span>
                  <span className="p-1 rounded-full bg-rose-600 text-white text-[10px]"><Heart className="w-2.5 h-2.5" /></span>
                  <span className="ml-1 font-medium text-slate-700 dark:text-slate-300">1,248 likes</span>
                </div>
                <span>184 comments • 42 reposts</span>
              </div>

              {/* Engagement Buttons */}
              <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-4 gap-1 text-center text-xs font-semibold text-slate-600 dark:text-slate-300">
                <div className="flex items-center justify-center gap-1.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <ThumbsUp className="w-4 h-4 text-slate-500" /> Like
                </div>
                <div className="flex items-center justify-center gap-1.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <MessageSquare className="w-4 h-4 text-slate-500" /> Comment
                </div>
                <div className="flex items-center justify-center gap-1.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <Repeat className="w-4 h-4 text-slate-500" /> Repost
                </div>
                <div className="flex items-center justify-center gap-1.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <Send className="w-4 h-4 text-slate-500" /> Send
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-[#0f1420] border-y border-slate-200/80 dark:border-slate-800">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-3">
                Everything you need to grow on LinkedIn
              </h2>
              <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base">
                Purpose-built tools to craft, polish, and publish high-performing posts.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Feature 1 */}
              <div className="bg-white dark:bg-[#161f30] p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0a66c2] flex items-center justify-center mb-4">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">AI Creator Studio</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Generate hooks, stories, breakdowns, and opinions tailored to your voice using Google Gemini AI.
                </p>
              </div>

              {/* Feature 2 */}
              <div className="bg-white dark:bg-[#161f30] p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mb-4">
                  <Layout className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Free Post Formatter</h3>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                    Free
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Apply bold, italic, and strikethrough Unicode formatting that renders cleanly on LinkedIn feeds.
                </p>
              </div>

              {/* Feature 3 */}
              <div className="bg-white dark:bg-[#161f30] p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0a66c2] flex items-center justify-center mb-4">
                  <Zap className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">1-Click Member Publishing</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Publish formatted posts directly to your personal LinkedIn profile with a single click.
                </p>
              </div>

              {/* Feature 4 */}
              <div className="bg-white dark:bg-[#161f30] p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="w-10 h-10 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 flex items-center justify-center mb-4">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">Custom AI Personalization</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Configure your background, industry, target audience, writing style, and custom instructions.
                </p>
              </div>

              {/* Feature 5 */}
              <div className="bg-white dark:bg-[#161f30] p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mb-4">
                  <Layout className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">Drafts Archive</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Keep your posts organized. Save drafts, edit text, copy content, and revisit ideas anytime.
                </p>
              </div>

              {/* Feature 6 */}
              <div className="bg-white dark:bg-[#161f30] p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center mb-4">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">Security & Privacy</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Enterprise-grade OAuth encryption. You retain 100% ownership and copyright of your generated posts.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-3">
              Simple, transparent pricing
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-sm">
              Pay for AI generation credits only. Formatter is always 100% free.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {pricingPlans.map((plan) => {
              const isPro = plan.id === 'pro';
              const isPopular = plan.popular;

              return (
                <div
                  key={plan.id}
                  className={`p-6 rounded-xl transition-all flex flex-col justify-between ${
                    isPro
                      ? 'bg-slate-900 text-white dark:bg-[#161f30] border-2 border-[#0a66c2] shadow-md relative'
                      : 'bg-white dark:bg-[#131a28] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  }`}
                >
                  {isPopular && (
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                      <span className="bg-[#0a66c2] text-white px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wider">
                        MOST POPULAR
                      </span>
                    </div>
                  )}

                  <div>
                    <div className="mb-4">
                      <h3 className={`text-base font-bold ${isPro ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                        {plan.name}
                      </h3>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold tracking-tight">
                          ${plan.monthlyPrice}
                        </span>
                        <span className={`text-xs ${isPro ? 'text-slate-300' : 'text-slate-500'}`}>
                          /month
                        </span>
                      </div>
                    </div>

                    <div className="mb-5 pb-5 border-b border-slate-100 dark:border-slate-800">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#0a66c2] mb-1">
                        {plan.monthlyCredits === 'unlimited' ? 'Unlimited' : plan.monthlyCredits} {plan.id === 'free' ? 'one-time' : ''} credits
                      </div>
                      <p className={`text-xs ${isPro ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                        {plan.description}
                      </p>
                    </div>

                    <ul className="space-y-2.5 mb-6 text-xs">
                      {plan.features.slice(0, 5).map((feature, idx) => (
                        feature.included && (
                          <li key={idx} className="flex items-center gap-2">
                            <CheckCircle2 className={`w-3.5 h-3.5 flex-shrink-0 ${isPro ? 'text-[#0a66c2]' : 'text-emerald-600'}`} />
                            <span className={isPro ? 'text-slate-200' : 'text-slate-600 dark:text-slate-300'}>
                              {feature.value || feature.name}
                            </span>
                          </li>
                        )
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/signup"
                    className={`w-full py-2.5 px-4 text-center rounded-lg font-semibold text-xs transition-colors ${
                      isPro
                        ? 'bg-[#0a66c2] hover:bg-[#004182] text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {plan.id === 'free' ? 'Start Free' : 'Get Started'}
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
