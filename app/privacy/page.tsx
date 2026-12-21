import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Shield, Lock, Eye, Database, UserCheck, FileText } from 'lucide-react';

export default function PrivacyPolicyPage() {
  return (
    <>
      <Header />
      
      <div className="min-h-screen bg-white dark:bg-[#0b0f17]">
        <article className="pt-32 pb-20 px-6">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-[#0a66c2]/10 rounded-full mb-6">
                <Shield className="w-8 h-8 text-[#0a66c2]" />
              </div>
              <h1 className="text-4xl md:text-5xl font-bold text-[#0f172a] dark:text-white mb-4">
                Privacy Policy
              </h1>
              <p className="text-[#475569] dark:text-[#94a3b8]">
                Last updated: January 18, 2026
              </p>
            </div>

            <div className="prose prose-lg max-w-none">
              <div className="space-y-8 text-[#0f172a] dark:text-white">
                
                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <Eye className="w-6 h-6 text-[#0a66c2]" />
                    <h2 className="text-2xl font-bold">Introduction</h2>
                  </div>
                  <p className="text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                    At HookedIn, we take your privacy seriously. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our LinkedIn content creation platform. Please read this privacy policy carefully.
                  </p>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <Database className="w-6 h-6 text-[#0a66c2]" />
                    <h2 className="text-2xl font-bold">Information We Collect</h2>
                  </div>
                  <div className="space-y-4 text-[#475569] dark:text-[#94a3b8]">
                    <div>
                      <h3 className="text-lg font-semibold text-[#0f172a] dark:text-white mb-2">Personal Information</h3>
                      <p className="leading-relaxed">
                        We collect information that you provide directly to us, including:
                      </p>
                      <ul className="list-disc list-inside mt-2 space-y-1 ml-4">
                        <li>Name and email address</li>
                        <li>Account credentials (password - stored encrypted)</li>
                        <li>Profile preferences (niche, tone)</li>
                        <li>Content you create (posts and drafts)</li>
                      </ul>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-[#0f172a] dark:text-white mb-2">API Keys</h3>
                      <p className="leading-relaxed">
                        You provide your own Gemini API keys, which we encrypt using AES-256-GCM encryption and store securely. We never have access to your unencrypted API keys.
                      </p>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-[#0f172a] dark:text-white mb-2">Usage Information</h3>
                      <p className="leading-relaxed">
                        We automatically collect certain information about your device and how you interact with our platform, including IP address, browser type, and activity logs.
                      </p>
                    </div>
                  </div>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <Lock className="w-6 h-6 text-[#0a66c2]" />
                    <h2 className="text-2xl font-bold">How We Use Your Information</h2>
                  </div>
                  <div className="text-[#475569] dark:text-[#94a3b8] space-y-2">
                    <p className="leading-relaxed">We use the information we collect to:</p>
                    <ul className="list-disc list-inside space-y-1 ml-4">
                      <li>Provide, maintain, and improve our services</li>
                      <li>Process your requests and generate content</li>
                      <li>Send you technical notices and support messages</li>
                      <li>Monitor and analyze usage patterns</li>
                      <li>Detect and prevent fraud or abuse</li>
                      <li>Comply with legal obligations</li>
                    </ul>
                  </div>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <UserCheck className="w-6 h-6 text-[#0a66c2]" />
                    <h2 className="text-2xl font-bold">Data Security</h2>
                  </div>
                  <p className="text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                    We implement appropriate technical and organizational security measures to protect your personal information, including:
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1 ml-4 text-[#475569] dark:text-[#94a3b8]">
                    <li>AES-256-GCM encryption for API keys</li>
                    <li>Bcrypt password hashing</li>
                    <li>JWT-based authentication</li>
                    <li>Secure HTTPS connections</li>
                    <li>Regular security audits</li>
                  </ul>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <FileText className="w-6 h-6 text-[#0a66c2]" />
                    <h2 className="text-2xl font-bold">Data Sharing and Disclosure</h2>
                  </div>
                  <p className="text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                    We do not sell, trade, or rent your personal information to third parties. We may share your information only in the following circumstances:
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1 ml-4 text-[#475569] dark:text-[#94a3b8]">
                    <li>With your consent</li>
                    <li>To comply with legal obligations</li>
                    <li>To protect our rights and prevent fraud</li>
                    <li>With service providers who assist in our operations (under strict confidentiality agreements)</li>
                  </ul>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <Shield className="w-6 h-6 text-[#0a66c2]" />
                    <h2 className="text-2xl font-bold">Your Rights</h2>
                  </div>
                  <p className="text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                    You have the right to:
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1 ml-4 text-[#475569] dark:text-[#94a3b8]">
                    <li>Access your personal information</li>
                    <li>Correct inaccurate data</li>
                    <li>Request deletion of your data</li>
                    <li>Export your data</li>
                    <li>Opt-out of marketing communications</li>
                    <li>Withdraw consent at any time</li>
                  </ul>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <Database className="w-6 h-6 text-[#0a66c2]" />
                    <h2 className="text-2xl font-bold">Data Retention</h2>
                  </div>
                  <p className="text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                    We retain your personal information for as long as necessary to provide our services and comply with legal obligations. You may request deletion of your account and data at any time through your account settings.
                  </p>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <FileText className="w-6 h-6 text-[#0a66c2]" />
                    <h2 className="text-2xl font-bold">Changes to This Policy</h2>
                  </div>
                  <p className="text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                    We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the “Last updated” date.
                  </p>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <UserCheck className="w-6 h-6 text-[#0a66c2]" />
                    <h2 className="text-2xl font-bold">Contact Us</h2>
                  </div>
                  <p className="text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                    If you have any questions about this Privacy Policy, please contact us at{' '}
                    <a href="mailto:info.adnansultan@gmail.com" className="text-[#0a66c2] hover:text-[#004182] transition-colors">
                      info.adnansultan@gmail.com
                    </a>
                  </p>
                </section>

              </div>
            </div>
          </div>
        </article>
      </div>

      <Footer />
    </>
  );
}
