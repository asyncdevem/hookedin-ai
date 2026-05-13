'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export default function ConnectLinkedInPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [linkedInConnected, setLinkedInConnected] = useState(false);
  const [linkedInProfile, setLinkedInProfile] = useState<{
    name: string;
    email: string;
    avatar?: string;
  } | null>(null);

  useEffect(() => {
    // Check if user is authenticated
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    setIsAuthenticated(true);

    // Check if LinkedIn is already connected
    checkLinkedInConnection(token);
  }, [router]);

  const checkLinkedInConnection = async (token: string) => {
    try {
      const res = await fetch('/api/user/profile', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (res.ok) {
        const data = await res.json();
        if (data.linkedinId) {
          setLinkedInConnected(true);
          setLinkedInProfile({
            name: data.name,
            email: data.email,
            avatar: data.avatar,
          });
          // Redirect to onboarding after a short delay
          setTimeout(() => {
            router.push('/onboarding');
          }, 1500);
        }
      }
    } catch (error) {
      console.error('Failed to check LinkedIn connection:', error);
    }
  };

  const handleConnectLinkedIn = () => {
    setIsLoading(true);
    // Redirect to LinkedIn OAuth with returnTo pointing to onboarding
    window.location.href = '/api/auth/linkedin?returnTo=/onboarding';
  };

  if (!isAuthenticated) {
    return (
      <>
        <Header />
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4 pt-20">
          <div className="text-center">
            <div className="loader mx-auto mb-4"></div>
            <p className="text-[#74739E] dark:text-[#9493b8]">Checking authentication...</p>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4 pt-20">
        <div className="w-full max-w-lg">
          <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
            {/* Progress Steps */}
            <div className="flex items-center justify-center mb-8">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div className="w-16 h-1 bg-green-500"></div>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${linkedInConnected ? 'bg-green-500' : 'bg-[#22AEAF]'}`}>
                  {linkedInConnected ? (
                    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span className="text-white text-sm font-bold">2</span>
                  )}
                </div>
                <div className={`w-16 h-1 ${linkedInConnected ? 'bg-[#22AEAF]' : 'bg-gray-200 dark:bg-gray-700'}`}></div>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${linkedInConnected ? 'bg-[#22AEAF]' : 'bg-gray-200 dark:bg-gray-700'}`}>
                  <span className={`text-sm font-bold ${linkedInConnected ? 'text-white' : 'text-gray-500 dark:text-gray-400'}`}>3</span>
                </div>
              </div>
            </div>
            <div className="flex justify-between text-xs text-[#74739E] dark:text-[#9493b8] mb-8 px-2">
              <span>Verify Email</span>
              <span>Connect LinkedIn</span>
              <span>Complete Setup</span>
            </div>

            {linkedInConnected ? (
              <div className="text-center">
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="w-8 h-8 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h1 className="text-2xl font-bold mb-4 text-[#2B2B6F] dark:text-white">LinkedIn connected!</h1>
                <p className="text-[#74739E] dark:text-[#9493b8] mb-2">
                  Your LinkedIn account has been successfully connected.
                </p>
                {linkedInProfile && (
                  <div className="bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg p-4 mb-4">
                    <div className="flex items-center gap-3">
                      {linkedInProfile.avatar ? (
                        <img src={linkedInProfile.avatar} alt="Profile" className="w-10 h-10 rounded-full" />
                      ) : (
                        <div className="w-10 h-10 bg-[#0077b5] rounded-full flex items-center justify-center">
                          <span className="text-white font-semibold">{linkedInProfile.name.charAt(0)}</span>
                        </div>
                      )}
                      <div className="text-left">
                        <p className="font-medium text-[#2B2B6F] dark:text-white">{linkedInProfile.name}</p>
                        <p className="text-sm text-[#74739E] dark:text-[#9493b8]">{linkedInProfile.email}</p>
                      </div>
                    </div>
                  </div>
                )}
                <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                  Redirecting you to complete your setup...
                </p>
              </div>
            ) : (
              <>
                <div className="text-center mb-8">
                  <div className="w-16 h-16 bg-[#0077b5]/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg className="w-8 h-8 text-[#0077b5]" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                    </svg>
                  </div>
                  <h1 className="text-2xl font-bold mb-4 text-[#2B2B6F] dark:text-white">Connect your LinkedIn account</h1>
                  <p className="text-[#74739E] dark:text-[#9493b8]">
                    To start creating and scheduling posts, you need to connect your LinkedIn account. This allows you to:
                  </p>
                </div>

                <div className="space-y-4 mb-8">
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-[#22AEAF]/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <svg className="w-4 h-4 text-[#22AEAF]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-medium text-[#2B2B6F] dark:text-white">Schedule posts directly</p>
                      <p className="text-sm text-[#74739E] dark:text-[#9493b8]">Post to your LinkedIn profile automatically</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-[#22AEAF]/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <svg className="w-4 h-4 text-[#22AEAF]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-medium text-[#2B2B6F] dark:text-white">Post to company pages</p>
                      <p className="text-sm text-[#74739E] dark:text-[#9493b8]">Manage content for pages you administer</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-[#22AEAF]/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <svg className="w-4 h-4 text-[#22AEAF]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-medium text-[#2B2B6F] dark:text-white">Track performance</p>
                      <p className="text-sm text-[#74739E] dark:text-[#9493b8]">Monitor your content engagement</p>
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleConnectLinkedIn}
                  disabled={isLoading}
                  className="w-full py-3 bg-[#0077b5] text-white rounded-lg font-medium hover:bg-[#006396] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5 flex items-center justify-center gap-3"
                >
                  {isLoading ? (
                    <>
                      <div className="loader border-white/30 border-t-white" style={{ width: '20px', height: '20px' }}></div>
                      <span>Connecting...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                      </svg>
                      <span>Connect LinkedIn Account</span>
                    </>
                  )}
                </button>

                <p className="mt-4 text-center text-xs text-[#74739E] dark:text-[#9493b8]">
                  We only request the permissions needed to post on your behalf. 
                  You can disconnect at any time in your settings.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}
