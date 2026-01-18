'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const NICHES = ['Tech', 'Career', 'Marketing', 'Sales', 'Leadership', 'Entrepreneurship', 'Finance', 'Other'];
const TONES = ['professional', 'conversational', 'bold', 'storytelling'];

export default function SettingsPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [niche, setNiche] = useState('');
  const [defaultTone, setDefaultTone] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    fetchProfile(token);
    checkApiKey(token);
  }, [router]);

  const fetchProfile = async (token: string) => {
    try {
      const res = await fetch('/api/user/profile', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      setName(data.name || '');
      setNiche(data.niche || '');
      setDefaultTone(data.defaultTone || '');
    } catch {
      console.error('Failed to fetch profile');
    }
  };

  const checkApiKey = async (token: string) => {
    try {
      const res = await fetch('/api/user/api-key', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      setHasApiKey(data.hasKey);
    } catch {
      console.error('Failed to check API key');
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    setMessage('');
    const token = localStorage.getItem('token');

    try {
      await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ name, niche, defaultTone }),
      });

      setMessage('Profile updated successfully');
    } catch {
      setMessage('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveApiKey = async () => {
    if (!apiKey) return;

    setSaving(true);
    setMessage('');
    const token = localStorage.getItem('token');

    try {
      await fetch('/api/user/api-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ apiKey }),
      });

      setMessage('API key updated successfully');
      setHasApiKey(true);
      setApiKey('');
    } catch {
      setMessage('Failed to update API key');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-900">
      <nav className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/dashboard" className="text-2xl font-bold">HookedIn</Link>
          <Link href="/dashboard" className="text-sm hover:text-zinc-600 dark:hover:text-zinc-400">
            Back to Dashboard
          </Link>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-6 py-12">
        <h2 className="text-3xl font-bold mb-8">Settings</h2>

        {message && (
          <div className="mb-6 p-3 bg-zinc-100 dark:bg-zinc-800 rounded text-sm">
            {message}
          </div>
        )}

        <div className="bg-white dark:bg-zinc-800 rounded-lg p-6 shadow-sm mb-6">
          <h3 className="text-xl font-semibold mb-4">Profile</h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Niche</label>
              <select
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              >
                <option value="">Select a niche</option>
                {NICHES.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Default Tone</label>
              <select
                value={defaultTone}
                onChange={(e) => setDefaultTone(e.target.value)}
                className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              >
                <option value="">Select a tone</option>
                {TONES.map((t) => (
                  <option key={t} value={t} className="capitalize">{t}</option>
                ))}
              </select>
            </div>

            <button
              onClick={handleSaveProfile}
              disabled={saving}
              className="w-full py-3 bg-black text-white dark:bg-white dark:text-black rounded-lg font-medium hover:opacity-90 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-800 rounded-lg p-6 shadow-sm">
          <h3 className="text-xl font-semibold mb-4">API Key</h3>

          <div className="mb-4">
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-2">
              Status: {hasApiKey ? '✓ API key configured' : '✗ No API key'}
            </p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Get your Gemini API key at{' '}
              <a href="https://makersuite.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="underline">
                Google AI Studio
              </a>
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                {hasApiKey ? 'Update API Key' : 'Add API Key'}
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza..."
                className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>

            <button
              onClick={handleSaveApiKey}
              disabled={!apiKey || saving}
              className="w-full py-3 bg-black text-white dark:bg-white dark:text-black rounded-lg font-medium hover:opacity-90 disabled:opacity-50"
            >
              {saving ? 'Saving...' : hasApiKey ? 'Update API Key' : 'Save API Key'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
