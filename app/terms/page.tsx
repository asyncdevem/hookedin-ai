import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { FileText, Scale, AlertCircle, UserCheck, Shield, Ban } from 'lucide-react';

export default function TermsOfServicePage() {
  return (
    <>
      <Header />
      
      <div className="min-h-screen bg-white dark:bg-[#1a1a2e]">
        <article className="pt-32 pb-20 px-6">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-[#22AEAF]/10 rounded-full mb-6">
                <Scale className="w-8 h-8 text-[#22AEAF]" />
              </div>
              <h1 className="text-4xl md:text-5xl font-bold text-[#2B2B6F] dark:text-white mb-4">
                Terms of Service
              </h1>
              <p className="text-[#74739E] dark:text-[#9493b8]">
                Last updated: January 18, 2026
              </p>
            </div>

            <div className="prose prose-lg max-w-none">
              <div className="space-y-8 text-[#2B2B6F] dark:text-white">
                
                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <FileText className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Agreement to Terms</h2>
                  </div>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    By accessing or using HookedIn ("the Service"), you agree to be bound by these Terms of Service. If you disagree with any part of these terms, you may not access the Service.
                  </p>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <UserCheck className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Use of Service</h2>
                  </div>
                  <div className="space-y-4 text-[#74739E] dark:text-[#9493b8]">
                    <div>
                      <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">Eligibility</h3>
                      <p className="leading-relaxed">
                        You must be at least 18 years old to use HookedIn. By using the Service, you represent and warrant that you meet this age requirement.
                      </p>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">Account Registration</h3>
                      <p className="leading-relaxed">
                        You must provide accurate, current, and complete information during registration. You are responsible for maintaining the confidentiality of your account credentials and for all activities under your account.
                      </p>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">API Keys</h3>
                      <p className="leading-relaxed">
                        You are responsible for obtaining and maintaining your own Gemini API keys. You agree to comply with Google's terms of service for the Gemini API. HookedIn is not responsible for any costs incurred through your API usage.
                      </p>
                    </div>
                  </div>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <Ban className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Prohibited Uses</h2>
                  </div>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed mb-3">
                    You agree not to use the Service to:
                  </p>
                  <ul className="list-disc list-inside space-y-2 ml-4 text-[#74739E] dark:text-[#9493b8]">
                    <li>Violate any laws or regulations</li>
                    <li>Infringe on intellectual property rights</li>
                    <li>Generate spam, misleading, or harmful content</li>
                    <li>Attempt to gain unauthorized access to the Service</li>
                    <li>Interfere with or disrupt the Service</li>
                    <li>Use the Service for any illegal or unauthorized purpose</li>
                    <li>Impersonate any person or entity</li>
                    <li>Collect or harvest information about other users</li>
                  </ul>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <FileText className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Content Ownership</h2>
                  </div>
                  <div className="space-y-4 text-[#74739E] dark:text-[#9493b8]">
                    <div>
                      <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">Your Content</h3>
                      <p className="leading-relaxed">
                        You retain all rights to the content you create using HookedIn. By using the Service, you grant us a limited license to store and process your content solely for the purpose of providing the Service.
                      </p>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">AI-Generated Content</h3>
                      <p className="leading-relaxed">
                        Content generated using AI through your API keys is subject to Google's Gemini API terms. You are responsible for reviewing and ensuring the appropriateness of all AI-generated content before publishing.
                      </p>
                    </div>
                  </div>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <Shield className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Service Availability</h2>
                  </div>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    We strive to provide reliable service but do not guarantee uninterrupted access. The Service is provided "as is" without warranties of any kind. We reserve the right to modify, suspend, or discontinue the Service at any time without notice.
                  </p>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <AlertCircle className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Limitation of Liability</h2>
                  </div>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    To the maximum extent permitted by law, HookedIn shall not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of profits or revenues, whether incurred directly or indirectly, or any loss of data, use, goodwill, or other intangible losses resulting from:
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1 ml-4 text-[#74739E] dark:text-[#9493b8]">
                    <li>Your use or inability to use the Service</li>
                    <li>Any unauthorized access to or use of our servers</li>
                    <li>Any bugs, viruses, or other harmful code</li>
                    <li>Any content or conduct of third parties</li>
                  </ul>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <Scale className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Indemnification</h2>
                  </div>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    You agree to indemnify and hold harmless HookedIn and its officers, directors, employees, and agents from any claims, damages, losses, liabilities, and expenses (including legal fees) arising from your use of the Service or violation of these Terms.
                  </p>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <FileText className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Termination</h2>
                  </div>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    We may terminate or suspend your account and access to the Service immediately, without prior notice or liability, for any reason, including breach of these Terms. Upon termination, your right to use the Service will immediately cease.
                  </p>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <AlertCircle className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Changes to Terms</h2>
                  </div>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    We reserve the right to modify these Terms at any time. We will notify users of any material changes by posting the new Terms on this page and updating the "Last updated" date. Your continued use of the Service after changes constitutes acceptance of the new Terms.
                  </p>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <Scale className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Governing Law</h2>
                  </div>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    These Terms shall be governed by and construed in accordance with the laws of the United States, without regard to its conflict of law provisions.
                  </p>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-4">
                    <UserCheck className="w-6 h-6 text-[#22AEAF]" />
                    <h2 className="text-2xl font-bold">Contact Information</h2>
                  </div>
                  <p className="text-[#74739E] dark:text-[#9493b8] leading-relaxed">
                    If you have any questions about these Terms, please contact us at{' '}
                    <a href="mailto:info.adnansultan@gmail.com" className="text-[#22AEAF] hover:text-[#1d9899] transition-colors">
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
