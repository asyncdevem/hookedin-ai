import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { Sparkles, Pen, Layout, Zap, Target, Save, Lock, TrendingUp, Users, Calendar, Shield } from 'lucide-react';

export default function Home() {
  return (
    <>
      <Header />
      
      <div className="min-h-screen bg-white dark:bg-[#1a1a2e]">
        {/* Hero Section */}
        <section className="pt-32 pb-20 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-4xl mx-auto">
              <div className="inline-flex items-center gap-2 mb-4 px-4 py-2 bg-[#22AEAF]/10 rounded-full">
                <Sparkles className="w-4 h-4 text-[#22AEAF]" />
                <span className="text-sm font-medium text-[#22AEAF]">
                  AI-Powered LinkedIn Content
                </span>
              </div>
              <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-6 text-[#2B2B6F] dark:text-white leading-tight">
                Generate LinkedIn posts that{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#2B2B6F] to-[#22AEAF]">
                  stop the scroll
                </span>
              </h1>
              <p className="text-xl md:text-2xl text-[#74739E] dark:text-[#9493b8] mb-8 leading-relaxed max-w-3xl mx-auto">
                Write better LinkedIn posts. Every day. AI-powered content generation with proven formatting for maximum engagement.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                <Link
                  href="/signup"
                  className="px-8 py-4 text-lg font-medium bg-[#2B2B6F] text-white rounded-lg hover:bg-[#1f1f52] transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-1 w-full sm:w-auto text-center"
                >
                  Start Writing Free
                </Link>
                <Link
                  href="/#how-it-works"
                  className="px-8 py-4 text-lg font-medium border-2 border-[#2B2B6F] text-[#2B2B6F] dark:text-white dark:border-white rounded-lg hover:bg-[#2B2B6F] hover:text-white dark:hover:bg-white dark:hover:text-[#2B2B6F] transition-all w-full sm:w-auto text-center"
                >
                  See How It Works
                </Link>
              </div>
              <p className="mt-6 text-sm text-[#74739E] dark:text-[#9493b8]">
                No credit card required • Use your own API key • Free forever
              </p>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-20 px-6 bg-[#F8F9FA] dark:bg-[#252540]">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold mb-4 text-[#2B2B6F] dark:text-white">
                Everything you need to create engaging posts
              </h2>
              <p className="text-xl text-[#74739E] dark:text-[#9493b8] max-w-2xl mx-auto">
                Powerful features designed for LinkedIn creators and professionals
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              <div className="bg-white dark:bg-[#1a1a2e] p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all border border-[#74739E]/10 group hover:-translate-y-1">
                <div className="w-14 h-14 bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Pen className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl font-semibold mb-3 text-[#2B2B6F] dark:text-white">
                  AI-Powered Generation
                </h3>
                <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                  Use your own Gemini API key to generate high-quality posts tailored to your niche, tone, and style. Complete control over your content.
                </p>
              </div>

              <div className="bg-white dark:bg-[#1a1a2e] p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all border border-[#74739E]/10 group hover:-translate-y-1">
                <div className="w-14 h-14 bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Layout className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl font-semibold mb-3 text-[#2B2B6F] dark:text-white">
                  LinkedIn Formatting
                </h3>
                <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                  Automatic formatting with attention-grabbing hooks, strategic line breaks, emojis, and hashtags optimized for maximum engagement.
                </p>
              </div>

              <div className="bg-white dark:bg-[#1a1a2e] p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all border border-[#74739E]/10 group hover:-translate-y-1">
                <div className="w-14 h-14 bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Zap className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl font-semibold mb-3 text-[#2B2B6F] dark:text-white">
                  One-Click Copy
                </h3>
                <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                  Copy your perfectly formatted post with one click. Formatting preserved and ready to paste directly into LinkedIn.
                </p>
              </div>

              <div className="bg-white dark:bg-[#1a1a2e] p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all border border-[#74739E]/10 group hover:-translate-y-1">
                <div className="w-14 h-14 bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Target className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl font-semibold mb-3 text-[#2B2B6F] dark:text-white">
                  Multiple Post Types
                </h3>
                <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                  Choose from educational, storytelling, opinion, or hook-based posts. Each optimized for different engagement goals.
                </p>
              </div>

              <div className="bg-white dark:bg-[#1a1a2e] p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all border border-[#74739E]/10 group hover:-translate-y-1">
                <div className="w-14 h-14 bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Save className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl font-semibold mb-3 text-[#2B2B6F] dark:text-white">
                  Draft Management
                </h3>
                <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                  Save your posts as drafts. Access your post history anytime. Never lose a great idea again.
                </p>
              </div>

              <div className="bg-white dark:bg-[#1a1a2e] p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all border border-[#74739E]/10 group hover:-translate-y-1">
                <div className="w-14 h-14 bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Lock className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl font-semibold mb-3 text-[#2B2B6F] dark:text-white">
                  Secure & Private
                </h3>
                <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                  Your API keys are encrypted at rest. We never see or store your content. Complete privacy and security.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="py-20 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold mb-4 text-[#2B2B6F] dark:text-white">
                How It Works
              </h2>
              <p className="text-xl text-[#74739E] dark:text-[#9493b8] max-w-2xl mx-auto">
                Start creating engaging LinkedIn posts in minutes
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              <div className="text-center">
                <div className="w-16 h-16 bg-[#22AEAF] text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-6 shadow-lg">
                  1
                </div>
                <h3 className="text-xl font-semibold mb-3 text-[#2B2B6F] dark:text-white">
                  Sign Up & Setup
                </h3>
                <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                  Create your free account and add your Gemini API key. Choose your niche and default tone.
                </p>
              </div>

              <div className="text-center">
                <div className="w-16 h-16 bg-[#22AEAF] text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-6 shadow-lg">
                  2
                </div>
                <h3 className="text-xl font-semibold mb-3 text-[#2B2B6F] dark:text-white">
                  Generate Content
                </h3>
                <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                  Enter your topic, select post type and tone. Click generate and watch AI create your post.
                </p>
              </div>

              <div className="text-center">
                <div className="w-16 h-16 bg-[#22AEAF] text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-6 shadow-lg">
                  3
                </div>
                <h3 className="text-xl font-semibold mb-3 text-[#2B2B6F] dark:text-white">
                  Copy & Post
                </h3>
                <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                  Review your formatted post, copy with one click, and paste directly into LinkedIn. Done!
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="py-20 px-6 bg-[#F8F9FA] dark:bg-[#252540]">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold mb-4 text-[#2B2B6F] dark:text-white">
                Simple, Credits-Based Pricing
              </h2>
              <p className="text-xl text-[#74739E] dark:text-[#9493b8] max-w-2xl mx-auto">
                Pay only for what you use. Format feature is always free.
              </p>
            </div>

            <div className="max-w-6xl mx-auto grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Free Plan */}
              <div className="bg-white dark:bg-[#1a1a2e] p-6 rounded-2xl shadow-lg border-2 border-[#74739E]/20 hover:border-[#22AEAF]/50 transition-all">
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">Free</h3>
                  <div className="mt-2">
                    <span className="text-4xl font-bold text-[#2B2B6F] dark:text-white">$0</span>
                    <span className="text-[#74739E] dark:text-[#9493b8]">/month</span>
                  </div>
                </div>
                <div className="mb-6">
                  <div className="text-sm font-semibold text-[#22AEAF] mb-2">10 one-time credits</div>
                  <p className="text-sm text-[#74739E] dark:text-[#9493b8]">Perfect for trying out</p>
                </div>
                <ul className="space-y-3 mb-6 text-sm">
                  <li className="flex items-start gap-2">
                    <Zap className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Unlimited formatting</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">10 AI generations</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Save className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Draft management</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Users className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Community support</span>
                  </li>
                </ul>
                <Link
                  href="/signup"
                  className="block w-full py-2.5 text-center border-2 border-[#2B2B6F] text-[#2B2B6F] dark:text-white dark:border-white rounded-lg font-medium hover:bg-[#2B2B6F] hover:text-white dark:hover:bg-white dark:hover:text-[#2B2B6F] transition-all text-sm"
                >
                  Get Started
                </Link>
              </div>

              {/* Starter Plan */}
              <div className="bg-white dark:bg-[#1a1a2e] p-6 rounded-2xl shadow-lg border-2 border-[#74739E]/20 hover:border-[#22AEAF]/50 transition-all">
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">Starter</h3>
                  <div className="mt-2">
                    <span className="text-4xl font-bold text-[#2B2B6F] dark:text-white">$19</span>
                    <span className="text-[#74739E] dark:text-[#9493b8]">/month</span>
                  </div>
                </div>
                <div className="mb-6">
                  <div className="text-sm font-semibold text-[#22AEAF] mb-2">100 credits/month</div>
                  <p className="text-sm text-[#74739E] dark:text-[#9493b8]">For individual creators</p>
                </div>
                <ul className="space-y-3 mb-6 text-sm">
                  <li className="flex items-start gap-2">
                    <Zap className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Everything in Free</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Target className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">All post types</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Calendar className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Schedule 10 posts/month</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <TrendingUp className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Rollover 50 credits</span>
                  </li>
                </ul>
                <Link
                  href="/signup"
                  className="block w-full py-2.5 text-center border-2 border-[#2B2B6F] text-[#2B2B6F] dark:text-white dark:border-white rounded-lg font-medium hover:bg-[#2B2B6F] hover:text-white dark:hover:bg-white dark:hover:text-[#2B2B6F] transition-all text-sm"
                >
                  Start Free Trial
                </Link>
              </div>

              {/* Pro Plan - Most Popular */}
              <div className="bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] p-6 rounded-2xl shadow-xl border-2 border-[#22AEAF] relative transform scale-105">
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="bg-white text-[#2B2B6F] px-3 py-1 rounded-full text-xs font-bold shadow-lg">
                    MOST POPULAR
                  </span>
                </div>
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-white">Pro</h3>
                  <div className="mt-2">
                    <span className="text-4xl font-bold text-white">$49</span>
                    <span className="text-white/80">/month</span>
                  </div>
                </div>
                <div className="mb-6">
                  <div className="text-sm font-semibold text-white mb-2">300 credits/month</div>
                  <p className="text-sm text-white/80">For active creators</p>
                </div>
                <ul className="space-y-3 mb-6 text-sm">
                  <li className="flex items-start gap-2">
                    <Zap className="w-4 h-4 text-white flex-shrink-0 mt-0.5" />
                    <span className="text-white">Everything in Starter</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Calendar className="w-4 h-4 text-white flex-shrink-0 mt-0.5" />
                    <span className="text-white">Unlimited scheduling</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <TrendingUp className="w-4 h-4 text-white flex-shrink-0 mt-0.5" />
                    <span className="text-white">Analytics dashboard</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Shield className="w-4 h-4 text-white flex-shrink-0 mt-0.5" />
                    <span className="text-white">Priority support</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-white flex-shrink-0 mt-0.5" />
                    <span className="text-white">Rollover 150 credits</span>
                  </li>
                </ul>
                <Link
                  href="/signup"
                  className="block w-full py-2.5 text-center bg-white text-[#2B2B6F] rounded-lg font-medium hover:bg-white/90 transition-all text-sm"
                >
                  Start Free Trial
                </Link>
              </div>

              {/* Business Plan */}
              <div className="bg-white dark:bg-[#1a1a2e] p-6 rounded-2xl shadow-lg border-2 border-[#74739E]/20 hover:border-[#22AEAF]/50 transition-all">
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">Business</h3>
                  <div className="mt-2">
                    <span className="text-4xl font-bold text-[#2B2B6F] dark:text-white">$99</span>
                    <span className="text-[#74739E] dark:text-[#9493b8]">/month</span>
                  </div>
                </div>
                <div className="mb-6">
                  <div className="text-sm font-semibold text-[#22AEAF] mb-2">750 credits/month</div>
                  <p className="text-sm text-[#74739E] dark:text-[#9493b8]">For power users</p>
                </div>
                <ul className="space-y-3 mb-6 text-sm">
                  <li className="flex items-start gap-2">
                    <Zap className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Everything in Pro</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Target className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Bulk generation</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Pen className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Custom templates</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Users className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Dedicated support</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <TrendingUp className="w-4 h-4 text-[#22AEAF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#74739E] dark:text-[#9493b8]">Rollover 300 credits</span>
                  </li>
                </ul>
                <Link
                  href="/signup"
                  className="block w-full py-2.5 text-center border-2 border-[#2B2B6F] text-[#2B2B6F] dark:text-white dark:border-white rounded-lg font-medium hover:bg-[#2B2B6F] hover:text-white dark:hover:bg-white dark:hover:text-[#2B2B6F] transition-all text-sm"
                >
                  Start Free Trial
                </Link>
              </div>
            </div>

            <div className="text-center mt-12 space-y-4">
              <p className="text-[#74739E] dark:text-[#9493b8]">
                <strong>1 credit = 1 basic post generation</strong> • Long-form posts: 2 credits • Format feature: Always FREE
              </p>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                All plans use your own Gemini API key • No hidden fees • Cancel anytime
              </p>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 px-6">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-4xl md:text-5xl font-bold mb-6 text-[#2B2B6F] dark:text-white">
              Ready to level up your LinkedIn game?
            </h2>
            <p className="text-xl text-[#74739E] dark:text-[#9493b8] mb-8 max-w-2xl mx-auto">
              Join creators who are already generating engaging LinkedIn posts with HookedIn
            </p>
            <Link
              href="/signup"
              className="inline-block px-8 py-4 text-lg font-medium bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-1"
            >
              Start Writing for Free
            </Link>
          </div>
        </section>
      </div>

      <Footer />
    </>
  );
}
