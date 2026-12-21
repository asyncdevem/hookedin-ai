'use client';

import { useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Mail, MessageSquare, Send, MapPin, Phone } from 'lucide-react';

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    // Simulate form submission
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    setSubmitted(true);
    setLoading(false);
    setFormData({ name: '', email: '', subject: '', message: '' });
    
    setTimeout(() => setSubmitted(false), 5000);
  };

  return (
    <>
      <Header />
      
      <div className="min-h-screen bg-white dark:bg-[#0b0f17]">
        <section className="pt-32 pb-20 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-[#0a66c2]/10 rounded-full mb-6">
                <MessageSquare className="w-8 h-8 text-[#0a66c2]" />
              </div>
              <h1 className="text-4xl md:text-5xl font-bold text-[#0f172a] dark:text-white mb-4">
                Get in Touch
              </h1>
              <p className="text-xl text-[#64748b] dark:text-[#94a3b8] max-w-2xl mx-auto">
                Have questions or feedback? We’d love to hear from you.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-12 max-w-6xl mx-auto">
              {/* Contact Form */}
              <div className="bg-[#ffffff] dark:bg-[#161f30] rounded-2xl p-8 border border-[#64748b]/20">
                <h2 className="text-2xl font-bold text-[#0f172a] dark:text-white mb-6">
                  Send us a message
                </h2>

                {submitted && (
                  <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-green-600 dark:text-green-400">
                    Thank you! We’ll get back to you soon.
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-[#0f172a] dark:text-white mb-2">
                      Name
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      className="w-full px-4 py-3 border border-[#64748b]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0a66c2] bg-white dark:bg-[#0b0f17] text-[#0f172a] dark:text-white"
                      placeholder="Your name"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#0f172a] dark:text-white mb-2">
                      Email
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                      className="w-full px-4 py-3 border border-[#64748b]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0a66c2] bg-white dark:bg-[#0b0f17] text-[#0f172a] dark:text-white"
                      placeholder="you@example.com"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#0f172a] dark:text-white mb-2">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      required
                      className="w-full px-4 py-3 border border-[#64748b]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0a66c2] bg-white dark:bg-[#0b0f17] text-[#0f172a] dark:text-white"
                      placeholder="How can we help?"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#0f172a] dark:text-white mb-2">
                      Message
                    </label>
                    <textarea
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      required
                      rows={6}
                      className="w-full px-4 py-3 border border-[#64748b]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0a66c2] bg-white dark:bg-[#0b0f17] text-[#0f172a] dark:text-white resize-none"
                      placeholder="Tell us more..."
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-[#0a66c2] text-white rounded-lg font-medium hover:bg-[#004182] transition-all shadow-md hover:shadow-lg disabled:opacity-50"
                  >
                    <Send className="w-5 h-5" />
                    {loading ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              </div>

              {/* Contact Information */}
              <div className="space-y-8">
                <div>
                  <h2 className="text-2xl font-bold text-[#0f172a] dark:text-white mb-6">
                    Contact Information
                  </h2>
                  <p className="text-[#64748b] dark:text-[#94a3b8] leading-relaxed mb-8">
                    Reach out to us through any of these channels. We typically respond within 24 hours.
                  </p>
                </div>

                <div className="space-y-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-[#0a66c2]/10 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Mail className="w-6 h-6 text-[#0a66c2]" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#0f172a] dark:text-white mb-1">
                        Email
                      </h3>
                      <a
                        href="mailto:info.adnansultan@gmail.com"
                        className="text-[#64748b] dark:text-[#94a3b8] hover:text-[#0a66c2] transition-colors"
                      >
                        info.adnansultan@gmail.com
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-[#0a66c2]/10 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Phone className="w-6 h-6 text-[#0a66c2]" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#0f172a] dark:text-white mb-1">
                        Phone
                      </h3>
                      <p className="text-[#64748b] dark:text-[#94a3b8]">
                        +1 (555) 123-4567
                      </p>
                      <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-1">
                        Mon-Fri, 9am-5pm EST
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-[#0a66c2]/10 rounded-lg flex items-center justify-center flex-shrink-0">
                      <MapPin className="w-6 h-6 text-[#0a66c2]" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#0f172a] dark:text-white mb-1">
                        Office
                      </h3>
                      <p className="text-[#64748b] dark:text-[#94a3b8]">
                        123 Content Street<br />
                        San Francisco, CA 94102<br />
                        United States
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-[#ffffff] dark:bg-[#161f30] rounded-2xl p-6 border border-[#64748b]/20 mt-8">
                  <h3 className="font-semibold text-[#0f172a] dark:text-white mb-3">
                    Frequently Asked Questions
                  </h3>
                  <p className="text-[#64748b] dark:text-[#94a3b8] text-sm leading-relaxed">
                    Before reaching out, check our FAQ section for quick answers to common questions about HookedIn, pricing, and features.
                  </p>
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
