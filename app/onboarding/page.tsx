'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const NICHES = ['Tech', 'Career', 'Marketing', 'Sales', 'Leadership', 'Entrepreneurship', 'Finance', 'Other'];
const TONES = ['professional', 'conversational', 'bold', 'storytelling'];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [niche, setNiche] = useState('');
  const [tone, setTone] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');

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

    try {
      await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ niche, defaultTone: tone }),
      });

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
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] dark:bg-[#1a1a2e] px-4">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2 text-[#2B2B6F] dark:text-white">Let's set up your account</h1>
          <p className="text-[#74739E] dark:text-[#9493b8]">Step {step} of 3</p>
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
                  onClick={() => setStep(1)}
                  className="flex-1 py-3 border border-[#74739E]/30 rounded-lg font-medium hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white transition-all"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep(3)}
                  disabled={!tone}
                  className="flex-1 py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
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
                  onClick={() => setStep(2)}
                  className="flex-1 py-3 border border-[#74739E]/30 rounded-lg font-medium hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white transition-all"
                >
                  Back
                </button>
                <button
                  onClick={handleComplete}
                  disabled={!apiKey}
                  className="flex-1 py-3 bg-[#2B2B6F] text-white rounded-lg font-medium hover:bg-[#1f1f52] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
                >
                  Complete Setup
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
