'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  User, 
  Sparkles, 
  Key, 
  Save, 
  AlertCircle, 
  CheckCircle,
  Brain,
  Target,
  MessageSquare
} from 'lucide-react';

const NICHES = ['Tech', 'Career', 'Marketing', 'Sales', 'Leadership', 'Entrepreneurship', 'Finance', 'Healthcare', 'Education', 'Design', 'Other'];
const TONES = ['professional', 'conversational', 'bold', 'storytelling', 'inspirational', 'humorous'];
const PERSONALITIES = [
  { value: 'thought_leader', label: 'Thought Leader', description: 'Share insights and industry expertise' },
  { value: 'storyteller', label: 'Storyteller', description: 'Engage through personal narratives' },
  { value: 'educator', label: 'Educator', description: 'Teach and explain concepts clearly' },
  { value: 'motivator', label: 'Motivator', description: 'Inspire and encourage others' },
  { value: 'analyst', label: 'Analyst', description: 'Data-driven and analytical approach' },
  { value: 'innovator', label: 'Innovator', description: 'Focus on new ideas and trends' },
];

interface UserSettings {
  name: string;
  niche: string;
  defaultTone: string;
  personality: string;
  systemPrompt: string;
  bio: string;
  expertise: string;
  targetAudience: string;
  writingStyle: string;
  keyTopics: string;
}

export default function SettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<UserSettings>({
    name: '',
    niche: '',
    defaultTone: '',
    personality: '',
    systemPrompt: '',
    bio: '',
    expertise: '',
    targetAudience: '',
    writingStyle: '',
    keyTopics: '',
  });
  
  const [apiKey, setApiKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [activeTab, setActiveTab] = useState<'profile' | 'ai' | 'api'>('profile');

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
      setSettings({
        name: data.name || '',
        niche: data.niche || '',
        defaultTone: data.defaultTone || '',
        personality: data.personality || '',
        systemPrompt: data.systemPrompt || '',
        bio: data.bio || '',
        expertise: data.expertise || '',
        targetAudience: data.targetAudience || '',
        writingStyle: data.writingStyle || '',
        keyTopics: data.keyTopics || '',
      });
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
    setMessage(null);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(settings),
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'Settings saved successfully!' });
        
        // Update localStorage user data
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          user.name = settings.name;
          user.niche = settings.niche;
          user.defaultTone = settings.defaultTone;
          localStorage.setItem('user', JSON.stringify(user));
        }
      } else {
        setMessage({ type: 'error', text: 'Failed to save settings' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Failed to save settings' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveApiKey = async () => {
    if (!apiKey) return;

    setTesting(true);
    setSaving(true);
    setMessage(null);
    setWelcomeMessage('');
    const token = localStorage.getItem('token');

    try {
      // First test the API key
      const testRes = await fetch('/api/user/api-key/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ apiKey }),
      });

      const testData = await testRes.json();
      setTesting(false);

      if (!testData.valid) {
        setMessage({ type: 'error', text: 'Invalid API key. Please check and try again.' });
        setSaving(false);
        return;
      }

      // Show welcome message
      if (testData.message) {
        setWelcomeMessage(testData.message);
      }

      // Save the API key
      await fetch('/api/user/api-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ apiKey }),
      });

      setMessage({ type: 'success', text: 'API key saved successfully!' });
      setHasApiKey(true);
      setApiKey('');
    } catch {
      setMessage({ type: 'error', text: 'Failed to update API key' });
      setTesting(false);
    } finally {
      setSaving(false);
    }
  };

  const generateDefaultPrompt = () => {
    const parts = [];
    
    if (settings.personality) {
      const personality = PERSONALITIES.find(p => p.value === settings.personality);
      parts.push(`You are a ${personality?.label.toLowerCase()} on LinkedIn.`);
    }
    
    if (settings.niche) {
      parts.push(`You specialize in ${settings.niche}.`);
    }
    
    if (settings.expertise) {
      parts.push(`Your expertise includes: ${settings.expertise}.`);
    }
    
    if (settings.targetAudience) {
      parts.push(`You write for: ${settings.targetAudience}.`);
    }
    
    if (settings.writingStyle) {
      parts.push(`Your writing style is: ${settings.writingStyle}.`);
    }
    
    parts.push('Create engaging, authentic LinkedIn posts that resonate with your audience.');
    
    setSettings({ ...settings, systemPrompt: parts.join(' ') });
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#1a1a2e]">
      <nav className="border-b border-[#74739E]/20 bg-white dark:bg-[#252540] shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/" className="text-2xl font-bold text-[#2B2B6F] dark:text-white">
            HookedIn
          </Link>
          <Link href="/dashboard" className="text-sm text-[#74739E] dark:text-[#9493b8] hover:text-[#22AEAF] transition-colors">
            Back to Dashboard
          </Link>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-6 py-12">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#2B2B6F] dark:text-white mb-2">Settings</h1>
          <p className="text-[#74739E] dark:text-[#9493b8]">
            Customize your profile and AI generation preferences
          </p>
        </div>

        {/* Message */}
        {message && (
          <div className={`mb-6 p-4 rounded-lg flex items-start gap-3 ${
            message.type === 'success'
              ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800'
              : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
          }`}>
            {message.type === 'success' ? (
              <CheckCircle className="text-green-500 flex-shrink-0 mt-0.5" size={20} />
            ) : (
              <AlertCircle className="text-red-500 flex-shrink-0 mt-0.5" size={20} />
            )}
            <span className={message.type === 'success' ? 'text-green-800 dark:text-green-300' : 'text-red-800 dark:text-red-300'}>
              {message.text}
            </span>
          </div>
        )}

        {welcomeMessage && (
          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 rounded-lg border border-blue-200 dark:border-blue-800">
            <p className="font-medium">🎉 {welcomeMessage}</p>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-[#74739E]/20">
          <button
            onClick={() => setActiveTab('profile')}
            className={`px-6 py-3 font-medium transition-all ${
              activeTab === 'profile'
                ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              <User size={18} />
              <span>Profile</span>
            </div>
          </button>
          <button
            onClick={() => setActiveTab('ai')}
            className={`px-6 py-3 font-medium transition-all ${
              activeTab === 'ai'
                ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              <Brain size={18} />
              <span>AI Preferences</span>
            </div>
          </button>
          <button
            onClick={() => setActiveTab('api')}
            className={`px-6 py-3 font-medium transition-all ${
              activeTab === 'api'
                ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              <Key size={18} />
              <span>API Key</span>
            </div>
          </button>
        </div>

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
            <div className="flex items-center gap-3 mb-6">
              <User className="text-[#22AEAF]" size={24} />
              <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                Personal Information
              </h3>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={settings.name}
                  onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                  placeholder="John Doe"
                  className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                  Professional Bio
                </label>
                <textarea
                  value={settings.bio}
                  onChange={(e) => setSettings({ ...settings, bio: e.target.value })}
                  placeholder="Tell us about yourself, your background, and what you do..."
                  rows={4}
                  className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] resize-none"
                />
                <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                  This helps AI understand your background and create more personalized content
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                    Primary Niche *
                  </label>
                  <select
                    value={settings.niche}
                    onChange={(e) => setSettings({ ...settings, niche: e.target.value })}
                    className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                  >
                    <option value="">Select your niche</option>
                    {NICHES.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                    Default Tone
                  </label>
                  <select
                    value={settings.defaultTone}
                    onChange={(e) => setSettings({ ...settings, defaultTone: e.target.value })}
                    className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                  >
                    <option value="">Select default tone</option>
                    {TONES.map((t) => (
                      <option key={t} value={t} className="capitalize">{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                  Areas of Expertise
                </label>
                <input
                  type="text"
                  value={settings.expertise}
                  onChange={(e) => setSettings({ ...settings, expertise: e.target.value })}
                  placeholder="e.g., AI, Machine Learning, Product Management"
                  className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                />
                <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                  Comma-separated list of your key skills and expertise
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                  Target Audience
                </label>
                <input
                  type="text"
                  value={settings.targetAudience}
                  onChange={(e) => setSettings({ ...settings, targetAudience: e.target.value })}
                  placeholder="e.g., Tech professionals, Startup founders, Marketing managers"
                  className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                />
                <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                  Who do you want to reach with your content?
                </p>
              </div>

              <button
                onClick={handleSaveProfile}
                disabled={saving}
                className="w-full px-6 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {saving ? (
                  <>
                    <div className="loader" style={{ width: '20px', height: '20px', borderWidth: '2px' }}></div>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save size={20} />
                    <span>Save Profile</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* AI Preferences Tab */}
        {activeTab === 'ai' && (
          <div className="space-y-6">
            {/* Personality */}
            <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
              <div className="flex items-center gap-3 mb-6">
                <Sparkles className="text-[#22AEAF]" size={24} />
                <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                  Content Personality
                </h3>
              </div>

              <div className="grid md:grid-cols-2 gap-4 mb-6">
                {PERSONALITIES.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => setSettings({ ...settings, personality: p.value })}
                    className={`p-4 rounded-lg border-2 text-left transition-all ${
                      settings.personality === p.value
                        ? 'border-[#22AEAF] bg-[#22AEAF]/10'
                        : 'border-[#74739E]/20 hover:border-[#22AEAF]/50'
                    }`}
                  >
                    <div className="font-semibold text-[#2B2B6F] dark:text-white mb-1">
                      {p.label}
                    </div>
                    <div className="text-sm text-[#74739E] dark:text-[#9493b8]">
                      {p.description}
                    </div>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                  Writing Style Preferences
                </label>
                <textarea
                  value={settings.writingStyle}
                  onChange={(e) => setSettings({ ...settings, writingStyle: e.target.value })}
                  placeholder="Describe your preferred writing style... e.g., 'I prefer short, punchy sentences with lots of emojis' or 'I like detailed, analytical posts with data'"
                  rows={3}
                  className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] resize-none"
                />
              </div>
            </div>

            {/* Topics */}
            <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
              <div className="flex items-center gap-3 mb-6">
                <Target className="text-[#22AEAF]" size={24} />
                <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                  Key Topics & Themes
                </h3>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                  Topics You Want to Cover
                </label>
                <textarea
                  value={settings.keyTopics}
                  onChange={(e) => setSettings({ ...settings, keyTopics: e.target.value })}
                  placeholder="List the main topics you want to write about... e.g., 'Remote work, productivity hacks, team management, work-life balance'"
                  rows={3}
                  className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] resize-none"
                />
                <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                  AI will use these topics to generate relevant content ideas
                </p>
              </div>
            </div>

            {/* System Prompt */}
            <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <MessageSquare className="text-[#22AEAF]" size={24} />
                  <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                    Custom System Prompt
                  </h3>
                </div>
                <button
                  onClick={generateDefaultPrompt}
                  className="px-4 py-2 text-sm border border-[#22AEAF] text-[#22AEAF] rounded-lg hover:bg-[#22AEAF]/10 transition-all"
                >
                  Generate from Profile
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                  System Prompt (Advanced)
                </label>
                <textarea
                  value={settings.systemPrompt}
                  onChange={(e) => setSettings({ ...settings, systemPrompt: e.target.value })}
                  placeholder="Enter a custom system prompt to guide AI generation... This will be sent to the AI model before generating content."
                  rows={6}
                  className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] resize-none font-mono text-sm"
                />
                <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                  Advanced: This prompt will be used to instruct the AI on how to generate content in your style
                </p>
              </div>

              <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertCircle className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" size={16} />
                  <div className="text-sm text-blue-800 dark:text-blue-300">
                    <p className="font-medium mb-1">Pro Tip:</p>
                    <p>Fill out your profile details above, then click "Generate from Profile" to create a personalized system prompt automatically!</p>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={handleSaveProfile}
              disabled={saving}
              className="w-full px-6 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <div className="loader" style={{ width: '20px', height: '20px', borderWidth: '2px' }}></div>
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save size={20} />
                  <span>Save AI Preferences</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* API Key Tab */}
        {activeTab === 'api' && (
          <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
            <div className="flex items-center gap-3 mb-6">
              <Key className="text-[#22AEAF]" size={24} />
              <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                Gemini API Key
              </h3>
            </div>

            <div className="mb-6 p-4 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-[#2B2B6F] dark:text-white">Status:</span>
                <span className={`text-sm font-semibold ${hasApiKey ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                  {hasApiKey ? '✓ API key configured' : '✗ No API key'}
                </span>
              </div>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                Get your free Gemini API key at{' '}
                <a 
                  href="https://makersuite.google.com/app/apikey" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="text-[#22AEAF] hover:underline"
                >
                  Google AI Studio
                </a>
              </p>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                  {hasApiKey ? 'Update API Key' : 'Add API Key'}
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIza..."
                  className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] font-mono"
                />
              </div>

              <button
                onClick={handleSaveApiKey}
                disabled={!apiKey || saving}
                className="w-full px-6 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {testing ? (
                  <>
                    <div className="loader" style={{ width: '20px', height: '20px', borderWidth: '2px' }}></div>
                    <span>Testing API key...</span>
                  </>
                ) : saving ? (
                  <>
                    <div className="loader" style={{ width: '20px', height: '20px', borderWidth: '2px' }}></div>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Key size={20} />
                    <span>{hasApiKey ? 'Update API Key' : 'Save API Key'}</span>
                  </>
                )}
              </button>

              <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertCircle className="text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" size={16} />
                  <div className="text-sm text-yellow-800 dark:text-yellow-300">
                    <p className="font-medium mb-1">Security Note:</p>
                    <p>Your API key is encrypted and stored securely. We never share your API key with third parties.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
