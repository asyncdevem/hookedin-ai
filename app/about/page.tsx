import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Target, Users, Zap, Heart, Lightbulb, TrendingUp } from 'lucide-react';

export default function AboutPage() {
  return (
    <>
      <Header />
      
      <div className="min-h-screen bg-white dark:bg-[#1a1a2e]">
        <section className="pt-32 pb-20 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-[#22AEAF]/10 rounded-full mb-6">
                <Heart className="w-8 h-8 text-[#22AEAF]" />
              </div>
              <h1 className="text-4xl md:text-5xl font-bold text-[#2B2B6F] dark:text-white mb-4">
                About HookedIn
              </h1>
              <p className="text-xl text-[#74739E] dark:text-[#9493b8] max-w-3xl mx-auto">
                Empowering professionals to create engaging LinkedIn content with AI-powered tools
              </p>
            </div>

            {/* Mission Section */}
            <div className="max-w-4xl mx-auto mb-20">
              <div className="bg-[#F8F9FA] dark:bg-[#252540] rounded-2xl p-8 md:p-12 border border-[#74739E]/20">
                <div className="flex items-center gap-3 mb-6">
                  <Target className="w-8 h-8 text-[#22AEAF]" />
                  <h2 className="text-3xl font-bold text-[#2B2B6F] dark:text-white">Our Mission</h2>
                </div>
                <p className="text-lg text-[#74739E] dark:text-[#9493b8] leading-relaxed mb-4">
                  At HookedIn, we believe that everyone has valuable insights to share on LinkedIn. Our mission is to remove the barriers that prevent professionals from consistently creating engaging content.
                </p>
                <p className="text-lg text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                  We combine the power of AI with proven LinkedIn formatting strategies to help you write posts that stop the scroll and drive meaningful engagement.
                </p>
              </div>
            </div>

            {/* Values Section */}
            <div className="mb-20">
              <h2 className="text-3xl font-bold text-[#2B2B6F] dark:text-white text-center mb-12">
                Our Values
              </h2>
              <div className="grid md:grid-cols-3 gap-8">
                <div className="bg-[#F8F9FA] dark:bg-[#252540] rounded-2xl p-8 border border-[#74739E]/20 hover:border-[#22AEAF]/50 transition-all">
                  <div className="w-14 h-14 bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] rounded-xl flex items-center justify-center mb-6">
                    <Users className="w-7 h-7 text-white" />
                  </div>
                  <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-3">
                    User-Centric
                  </h3>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    Your success is our success. We build features based on real user needs and continuously improve based on feedback.
                  </p>
                </div>

                <div className="bg-[#F8F9FA] dark:bg-[#252540] rounded-2xl p-8 border border-[#74739E]/20 hover:border-[#22AEAF]/50 transition-all">
                  <div className="w-14 h-14 bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] rounded-xl flex items-center justify-center mb-6">
                    <Zap className="w-7 h-7 text-white" />
                  </div>
                  <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-3">
                    Simplicity
                  </h3>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    Creating great content shouldn't be complicated. We focus on intuitive design and streamlined workflows.
                  </p>
                </div>

                <div className="bg-[#F8F9FA] dark:bg-[#252540] rounded-2xl p-8 border border-[#74739E]/20 hover:border-[#22AEAF]/50 transition-all">
                  <div className="w-14 h-14 bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] rounded-xl flex items-center justify-center mb-6">
                    <Lightbulb className="w-7 h-7 text-white" />
                  </div>
                  <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white mb-3">
                    Innovation
                  </h3>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    We leverage cutting-edge AI technology while maintaining the human touch that makes content authentic.
                  </p>
                </div>
              </div>
            </div>

            {/* Story Section */}
            <div className="max-w-4xl mx-auto mb-20">
              <h2 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-8 text-center">
                Our Story
              </h2>
              <div className="space-y-6 text-lg text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                <p>
                  HookedIn was born from a simple observation: many talented professionals struggle to maintain a consistent LinkedIn presence. They have valuable insights to share but find it challenging to craft engaging posts that resonate with their audience.
                </p>
                <p>
                  We realized that the combination of AI technology and proven content formatting strategies could solve this problem. By allowing users to bring their own API keys, we created a sustainable model that puts users in control while keeping costs transparent.
                </p>
                <p>
                  Today, HookedIn helps professionals across industries create LinkedIn content that drives engagement, builds authority, and grows their network.
                </p>
              </div>
            </div>

            {/* Why Choose Us Section */}
            <div className="bg-gradient-to-br from-[#2B2B6F] to-[#22AEAF] rounded-2xl p-8 md:p-12 text-white">
              <div className="max-w-3xl mx-auto text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-full mb-6">
                  <TrendingUp className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-3xl font-bold mb-6">Why Choose HookedIn?</h2>
                <div className="grid md:grid-cols-2 gap-6 text-left">
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <span className="text-sm">✓</span>
                    </div>
                    <div>
                      <h3 className="font-semibold mb-1">No Hidden Costs</h3>
                      <p className="text-white/80 text-sm">Use your own API key and pay only for what you use</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <span className="text-sm">✓</span>
                    </div>
                    <div>
                      <h3 className="font-semibold mb-1">Privacy First</h3>
                      <p className="text-white/80 text-sm">Your data is encrypted and never shared</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <span className="text-sm">✓</span>
                    </div>
                    <div>
                      <h3 className="font-semibold mb-1">Proven Formatting</h3>
                      <p className="text-white/80 text-sm">LinkedIn-optimized structure for maximum engagement</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <span className="text-sm">✓</span>
                    </div>
                    <div>
                      <h3 className="font-semibold mb-1">Always Improving</h3>
                      <p className="text-white/80 text-sm">Regular updates based on user feedback</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </>
  );
}
