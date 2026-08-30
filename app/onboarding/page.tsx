'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

const NICHES = ['Tech', 'Career', 'Marketing', 'Sales', 'Leadership', 'Entrepreneurship', 'Finance', 'Other'];
const TONES = ['professional', 'conversational', 'bold', 'storytelling'];

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState(1);
  const [niche, setNiche] = useState('');
  const [tone, setTone] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [timezone, setTimezone] = useState('');
  const [country, setCountry] = useState('');
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Handle OAuth callback with token in URL (from LinkedIn/GitHub signup)
    const urlToken = searchParams.get('token');
    
    if (urlToken) {
      console.log('[Onboarding] OAuth callback detected, storing token...');
      localStorage.setItem('token', urlToken);
      // Fetch user profile data
      fetchUserProfile(urlToken);
      // Clean URL by replacing state without reloading
      router.replace('/onboarding');
      setIsLoading(false);
      return;
    }

    // Check authentication
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    
    // Auto-detect timezone and country
    try {
      const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      setTimezone(detectedTimezone);
      
      // Try to get country from timezone (basic mapping)
      const timezoneToCountry: Record<string, string> = {
        'America/New_York': 'United States',
        'America/Chicago': 'United States',
        'America/Denver': 'United States',
        'America/Los_Angeles': 'United States',
        'Europe/London': 'United Kingdom',
        'Europe/Paris': 'France',
        'Europe/Berlin': 'Germany',
        'Asia/Dubai': 'United Arab Emirates',
        'Asia/Karachi': 'Pakistan',
        'Asia/Kolkata': 'India',
        'Asia/Dhaka': 'Bangladesh',
        'Asia/Bangkok': 'Thailand',
        'Asia/Shanghai': 'China',
        'Asia/Tokyo': 'Japan',
        'Australia/Sydney': 'Australia',
      };
      
      const detectedCountry = timezoneToCountry[detectedTimezone] || '';
      setCountry(detectedCountry);
    } catch (error) {
      console.error('Failed to detect timezone:', error);
      setTimezone('UTC');
    }
    
    setIsLoading(false);
  }, [router, searchParams]);

  const fetchUserProfile = async (token: string) => {
    try {
      const res = await fetch('/api/user/profile', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        // Store in localStorage
        localStorage.setItem('user', JSON.stringify({
          id: data.id,
          email: data.email,
          name: data.name,
          role: data.role,
          avatar: data.avatar,
          subscriptionTier: data.subscriptionTier,
          subscriptionStatus: data.subscriptionStatus,
          creditsRemaining: data.creditsRemaining,
          creditsTotal: data.creditsTotal,
          creditsResetDate: data.creditsResetDate,
          isPaid: data.isPaid,
          hasLinkedInAuth: data.hasLinkedInAuth,
          emailVerified: data.emailVerified,
          onboardingCompleted: data.onboardingCompleted,
        }));
      }
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
    }
  };

  const handleTestKey = async () => {
    setTesting(true);
    setError('');

    try {
      const res = await fetch('/api/user/api-key/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey }),
      });

      const data = await res.json();

      if (!data.valid) {
        setError('Invalid API key. Please check and try again.');
      }
    } catch {
      setError('Failed to test API key');
    } finally {
      setTesting(false);
    }
  };

  const handleComplete = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          niche, 
          defaultTone: tone, 
          timezone, 
          country,
          onboardingCompleted: true 
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to save profile');
      }

      await fetch('/api/user/api-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ apiKey }),
      });

      router.push('/dashboard');
    } catch {
      setError('Failed to save settings');
      setLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-[#74739E] dark:text-[#9493b8]">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2 text-[#2B2B6F] dark:text-white">Let&apos;s set up your account</h1>
          <p className="text-[#74739E] dark:text-[#9493b8]">Step {step} of 4</p>
        </div>

        {/* Progress Bar */}
        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center space-x-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step > 1 ? 'bg-green-500' : 'bg-[#22AEAF]'}`}>
              {step > 1 ? (
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <span className="text-white text-sm font-bold">1</span>
              )}
            </div>
            <div className={`w-12 h-1 ${step > 1 ? 'bg-green-500' : 'bg-gray-200 dark:bg-gray-700'}`}></div>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step > 2 ? 'bg-green-500' : step === 2 ? 'bg-[#22AEAF]' : 'bg-gray-200 dark:bg-gray-700'}`}>
              {step > 2 ? (
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <span className={`text-sm font-bold ${step === 2 ? 'text-white' : 'text-gray-500 dark:text-gray-400'}`}>2</span>
              )}
            </div>
            <div className={`w-12 h-1 ${step > 2 ? 'bg-green-500' : 'bg-gray-200 dark:bg-gray-700'}`}></div>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step > 3 ? 'bg-green-500' : step === 3 ? 'bg-[#22AEAF]' : 'bg-gray-200 dark:bg-gray-700'}`}>
              {step > 3 ? (
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <span className={`text-sm font-bold ${step === 3 ? 'text-white' : 'text-gray-500 dark:text-gray-400'}`}>3</span>
              )}
            </div>
            <div className={`w-12 h-1 ${step > 3 ? 'bg-green-500' : 'bg-gray-200 dark:bg-gray-700'}`}></div>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step === 4 ? 'bg-[#22AEAF]' : 'bg-gray-200 dark:bg-gray-700'}`}>
              <span className={`text-sm font-bold ${step === 4 ? 'text-white' : 'text-gray-500 dark:text-gray-400'}`}>4</span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
          {step === 1 && (
            <div>
              <h2 className="text-xl font-semibold mb-4 text-[#2B2B6F] dark:text-white">Select your LinkedIn niche</h2>
              <div className="grid grid-cols-2 gap-3 mb-6">
                {NICHES.map((n) => (
                  <button
                    key={n}
                    onClick={() => setNiche(n)}
                    className={`p-4 border rounded-lg text-left transition-all ${
                      niche === n
                        ? 'border-[#22AEAF] bg-[#22AEAF]/10 text-[#2B2B6F] dark:text-white shadow-md'
                        : 'border-[#74739E]/30 hover:border-[#22AEAF]/50 text-[#2B2B6F] dark:text-white'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setStep(2)}
                disabled={!niche}
                className="w-full py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
              >
                Continue
              </button>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-xl font-semibold mb-4 text-[#2B2B6F] dark:text-white">Confirm your location</h2>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-4">
                This helps us schedule posts at the right time in your local timezone.
              </p>
              
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">
                    Timezone
                  </label>
                  <input
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    placeholder="e.g., Asia/Karachi"
                    className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] focus:border-transparent transition-all"
                  />
                  <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                    Detected: {timezone || 'UTC'}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 text-[#2B2B6F] dark:text-white">
                    Country (Optional)
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="e.g., Pakistan"
                    className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] focus:border-transparent transition-all"
                  />
                </div>
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 py-3 border border-[#74739E]/30 rounded-lg font-medium hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white transition-all"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep(3)}
                  disabled={!timezone}
                  className="flex-1 py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="text-xl font-semibold mb-4 text-[#2B2B6F] dark:text-white">Choose your default tone</h2>
              <div className="space-y-3 mb-6">
                {TONES.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTone(t)}
                    className={`w-full p-4 border rounded-lg text-left transition-all ${
                      tone === t
                        ? 'border-[#22AEAF] bg-[#22AEAF]/10 shadow-md'
                        : 'border-[#74739E]/30 hover:border-[#22AEAF]/50'
                    }`}
                  >
                    <div className="font-medium capitalize text-[#2B2B6F] dark:text-white">{t}</div>
                  </button>
                ))}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setStep(2)}
                  className="flex-1 py-3 border border-[#74739E]/30 rounded-lg font-medium hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white transition-all"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep(4)}
                  disabled={!tone}
                  className="flex-1 py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <h2 className="text-xl font-semibold mb-2 text-[#2B2B6F] dark:text-white">Add your Gemini API key</h2>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-4">
                Your API key is encrypted and never shared. Get one at{' '}
                <a href="https://makersuite.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-[#22AEAF] hover:text-[#1d9899] underline transition-colors">
                  Google AI Studio
                </a>
              </p>

              {error && (
                <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm border border-red-200 dark:border-red-800">
                  {error}
                </div>
              )}

              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza..."
                className="w-full px-4 py-3 border border-[#74739E]/30 dark:border-[#74739E]/50 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] focus:border-transparent transition-all mb-3"
              />

              <button
                onClick={handleTestKey}
                disabled={!apiKey || testing}
                className="w-full py-2 mb-4 border border-[#74739E]/30 rounded-lg font-medium hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] disabled:opacity-50 disabled:cursor-not-allowed text-[#2B2B6F] dark:text-white transition-all"
              >
                {testing ? 'Testing...' : 'Test Key'}
              </button>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep(3)}
                  className="flex-1 py-3 border border-[#74739E]/30 rounded-lg font-medium hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white transition-all"
                >
                  Back
                </button>
                <button
                  onClick={handleComplete}
                  disabled={!apiKey || loading}
                  className="flex-1 py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="loader border-white/30 border-t-white" style={{ width: '16px', height: '16px' }}></div>
                      <span>Saving...</span>
                    </>
                  ) : (
                    'Complete Setup'
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4">
        <div className="text-center">
          <div className="loader mx-auto mb-4"></div>
          <p className="text-[#74739E] dark:text-[#9493b8]">Loading...</p>
        </div>
      </div>
    }>
      <OnboardingContent />
    </Suspense>
  );
}
