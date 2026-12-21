'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import { 
  User, 
  Sparkles, 
  Key, 
  Save, 
  AlertCircle, 
  CheckCircle,
  Brain,
  Target,
  MessageSquare,
  Camera,
  Trash2,
  Upload,
  Linkedin,
  Plus,
  Shield,
  Star,
  Edit3,
  ExternalLink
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

// Country to Timezone mapping
const COUNTRY_TIMEZONES: Record<string, string[]> = {
  'United States': ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu'],
  'Canada': ['America/Toronto', 'America/Vancouver', 'America/Edmonton', 'America/Winnipeg', 'America/Halifax'],
  'United Kingdom': ['Europe/London'],
  'Ireland': ['Europe/Dublin'],
  'Germany': ['Europe/Berlin'],
  'France': ['Europe/Paris'],
  'Spain': ['Europe/Madrid'],
  'Italy': ['Europe/Rome'],
  'Netherlands': ['Europe/Amsterdam'],
  'Belgium': ['Europe/Brussels'],
  'Switzerland': ['Europe/Zurich'],
  'Austria': ['Europe/Vienna'],
  'Sweden': ['Europe/Stockholm'],
  'Norway': ['Europe/Oslo'],
  'Denmark': ['Europe/Copenhagen'],
  'Finland': ['Europe/Helsinki'],
  'Poland': ['Europe/Warsaw'],
  'Czech Republic': ['Europe/Prague'],
  'Portugal': ['Europe/Lisbon'],
  'Greece': ['Europe/Athens'],
  'Turkey': ['Europe/Istanbul'],
  'Russia': ['Europe/Moscow', 'Asia/Yekaterinburg', 'Asia/Novosibirsk', 'Asia/Vladivostok'],
  'Pakistan': ['Asia/Karachi'],
  'India': ['Asia/Kolkata'],
  'Bangladesh': ['Asia/Dhaka'],
  'Sri Lanka': ['Asia/Colombo'],
  'Nepal': ['Asia/Kathmandu'],
  'Afghanistan': ['Asia/Kabul'],
  'Iran': ['Asia/Tehran'],
  'Saudi Arabia': ['Asia/Riyadh'],
  'UAE': ['Asia/Dubai'],
  'Qatar': ['Asia/Qatar'],
  'Kuwait': ['Asia/Kuwait'],
  'Oman': ['Asia/Muscat'],
  'Bahrain': ['Asia/Bahrain'],
  'Israel': ['Asia/Jerusalem'],
  'Jordan': ['Asia/Amman'],
  'Lebanon': ['Asia/Beirut'],
  'Egypt': ['Africa/Cairo'],
  'South Africa': ['Africa/Johannesburg'],
  'Kenya': ['Africa/Nairobi'],
  'Nigeria': ['Africa/Lagos'],
  'Morocco': ['Africa/Casablanca'],
  'China': ['Asia/Shanghai', 'Asia/Urumqi'],
  'Japan': ['Asia/Tokyo'],
  'South Korea': ['Asia/Seoul'],
  'Taiwan': ['Asia/Taipei'],
  'Hong Kong': ['Asia/Hong_Kong'],
  'Singapore': ['Asia/Singapore'],
  'Malaysia': ['Asia/Kuala_Lumpur'],
  'Indonesia': ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'],
  'Thailand': ['Asia/Bangkok'],
  'Vietnam': ['Asia/Ho_Chi_Minh'],
  'Philippines': ['Asia/Manila'],
  'Myanmar': ['Asia/Yangon'],
  'Australia': ['Australia/Sydney', 'Australia/Melbourne', 'Australia/Brisbane', 'Australia/Perth', 'Australia/Adelaide', 'Australia/Darwin'],
  'New Zealand': ['Pacific/Auckland'],
  'Fiji': ['Pacific/Fiji'],
  'Brazil': ['America/Sao_Paulo', 'America/Manaus', 'America/Fortaleza'],
  'Argentina': ['America/Argentina/Buenos_Aires'],
  'Chile': ['America/Santiago'],
  'Colombia': ['America/Bogota'],
  'Peru': ['America/Lima'],
  'Venezuela': ['America/Caracas'],
  'Mexico': ['America/Mexico_City', 'America/Tijuana', 'America/Cancun'],
};

// All unique timezones for dropdown
const ALL_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Vancouver',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Amsterdam',
  'Europe/Stockholm',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Dhaka',
  'Asia/Bangkok',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Asia/Singapore',
  'Australia/Sydney',
  'Pacific/Auckland',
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
  timezone: string;
  country: string;
  avatar?: string | null;
}

interface LinkedInAccount {
  id: string;
  linkedinId: string;
  name: string;
  email?: string | null;
  avatar?: string | null;
  isPrimary: boolean;
  isActive: boolean;
  accountType: string;
  createdAt: string;
}

interface AccountLimit {
  current: number;
  max: number;
  tier: string;
  canAddMore: boolean;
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
    timezone: '',
    country: '',
  });
  
  const [apiKey, setApiKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [activeTab, setActiveTab] = useState<'profile' | 'ai' | 'api' | 'accounts' | 'mcp' | 'knowledge' | 'security'>('profile');
  
  // Profile picture state
  const [avatar, setAvatar] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  
  // LinkedIn accounts state
  const [linkedInAccounts, setLinkedInAccounts] = useState<LinkedInAccount[]>([]);
  const [accountLimit, setAccountLimit] = useState<AccountLimit | null>(null);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  
  // GitHub connection state
  const [githubConnected, setGithubConnected] = useState(false);
  const [hasPassword, setHasPassword] = useState(true); // Assume true by default
  
  // Password setup state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [settingPassword, setSettingPassword] = useState(false);

  // MCP API Keys state
  interface McpApiKey {
    id: string;
    keyName: string;
    keyPrefix: string;
    lastUsedAt: string | null;
    expiresAt: string | null;
    isActive: boolean;
    createdAt: string;
  }
  const [mcpApiKeys, setMcpApiKeys] = useState<McpApiKey[]>([]);
  const [loadingMcpKeys, setLoadingMcpKeys] = useState(false);
  const [creatingMcpKey, setCreatingMcpKey] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyExpireDays, setNewKeyExpireDays] = useState<number | ''>('');
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    // Allow deep links such as /settings?tab=accounts from the dashboard.
    const requestedTab = new URLSearchParams(window.location.search).get('tab');
    if (requestedTab === 'accounts') setActiveTab('accounts');

    fetchProfile(token);
    checkApiKey(token);
    fetchLinkedInAccounts(token);
    fetchMcpApiKeys(token);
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
        timezone: data.timezone || 'UTC',
        country: data.country || '',
        avatar: data.avatar || null,
      });
      setAvatar(data.avatar || null);
      
      // Check if GitHub is connected
      setGithubConnected(!!data.githubId || (data.avatar && data.avatar.includes('github')));
      
      // Check if user has password (not OAuth-only)
      setHasPassword(!!data.hasPassword);
    } catch {
      console.error('Failed to fetch profile');
    }
  };

  const fetchLinkedInAccounts = async (token: string) => {
    setLoadingAccounts(true);
    try {
      const res = await fetch('/api/user/linkedin-accounts', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setLinkedInAccounts(data.accounts || []);
        setAccountLimit(data.limit || null);
      }
    } catch (error) {
      console.error('Failed to fetch LinkedIn accounts:', error);
    } finally {
      setLoadingAccounts(false);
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

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'File too large. Maximum size is 5MB.' });
      return;
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      setMessage({ type: 'error', text: 'Invalid file type. Only JPEG, PNG, WEBP, and GIF are allowed.' });
      return;
    }

    setUploadingAvatar(true);
    setMessage(null);
    const token = localStorage.getItem('token');

    try {
      const formData = new FormData();
      formData.append('avatar', file);

      const res = await fetch('/api/user/profile/avatar', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        setAvatar(data.avatar);
        setMessage({ type: 'success', text: 'Profile picture uploaded successfully!' });
        
        // Update localStorage
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          user.avatar = data.avatar;
          localStorage.setItem('user', JSON.stringify(user));
        }
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to upload profile picture' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to upload profile picture' });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAvatarRemove = async () => {
    if (!confirm('Are you sure you want to remove your profile picture?')) return;

    setRemovingAvatar(true);
    setMessage(null);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/user/profile/avatar', {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (res.ok) {
        setAvatar(null);
        setMessage({ type: 'success', text: 'Profile picture removed successfully!' });
        
        // Update localStorage
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          user.avatar = null;
          localStorage.setItem('user', JSON.stringify(user));
        }
      } else {
        setMessage({ type: 'error', text: 'Failed to remove profile picture' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to remove profile picture' });
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handleSetPrimary = async (accountId: string) => {
    const token = localStorage.getItem('token');
    setMessage(null);

    try {
      const res = await fetch(`/api/user/linkedin-accounts/${accountId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ isPrimary: true }),
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'Primary account updated successfully!' });
        fetchLinkedInAccounts(token!);
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.error || 'Failed to update primary account' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to update primary account' });
    }
  };

  const handleDeleteAccount = async (accountId: string, accountName: string) => {
    if (!confirm(`Are you sure you want to remove "${accountName}" from your LinkedIn accounts?`)) return;

    const token = localStorage.getItem('token');
    setMessage(null);

    try {
      const res = await fetch(`/api/user/linkedin-accounts/${accountId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'LinkedIn account removed successfully!' });
        fetchLinkedInAccounts(token!);
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.error || 'Failed to remove account' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to remove account' });
    }
  };

  // MCP API Key Functions
  const fetchMcpApiKeys = async (token: string) => {
    setLoadingMcpKeys(true);
    try {
      const res = await fetch('/api/user/mcp-api-keys', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMcpApiKeys(data.apiKeys || []);
      }
    } catch (error) {
      console.error('Failed to fetch MCP API keys:', error);
    } finally {
      setLoadingMcpKeys(false);
    }
  };

  const handleCreateMcpKey = async () => {
    if (!newKeyName.trim()) {
      setMessage({ type: 'error', text: 'Please enter a key name' });
      return;
    }

    setCreatingMcpKey(true);
    setMessage(null);
    setGeneratedKey(null);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/user/mcp-api-keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newKeyName.trim(),
          expiresInDays: newKeyExpireDays || undefined,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setGeneratedKey(data.apiKey.key);
        setMessage({ type: 'success', text: 'API key created successfully! Copy it now - you won\'t see it again.' });
        setNewKeyName('');
        setNewKeyExpireDays('');
        fetchMcpApiKeys(token!);
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to create API key' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to create API key' });
    } finally {
      setCreatingMcpKey(false);
    }
  };

  const handleRevokeMcpKey = async (keyId: string, keyName: string) => {
    if (!confirm(`Are you sure you want to revoke "${keyName}"? This action cannot be undone.`)) return;

    const token = localStorage.getItem('token');
    setMessage(null);

    try {
      const res = await fetch(`/api/user/mcp-api-keys?keyId=${keyId}&permanent=false`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'API key revoked successfully!' });
        fetchMcpApiKeys(token!);
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.error || 'Failed to revoke API key' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to revoke API key' });
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    // Validation
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters long');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }

    setSettingPassword(true);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/user/set-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ password: newPassword }),
      });

      const data = await res.json();

      if (res.ok) {
        setPasswordSuccess('Password set successfully! You can now login with email and password.');
        setHasPassword(true);
        setShowPasswordForm(false);
        setNewPassword('');
        setConfirmPassword('');
        setMessage({ type: 'success', text: 'Password set successfully!' });
      } else {
        setPasswordError(data.error || 'Failed to set password');
      }
    } catch (error) {
      setPasswordError('Network error. Please try again.');
    } finally {
      setSettingPassword(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setMessage({ type: 'success', text: 'Copied to clipboard!' });
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] p-4 sm:p-6 lg:p-8">
        <div className="max-w-5xl mx-auto">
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

        {/* Tabs - Responsive with scroll indicators */}
        <div className="relative mb-6">
          <div className="flex gap-1 border-b border-[#74739E]/20 overflow-x-auto pb-0 scrollbar-thin scrollbar-thumb-[#22AEAF]/20 scrollbar-track-transparent hover:scrollbar-thumb-[#22AEAF]/40">
            <button
              onClick={() => setActiveTab('profile')}
              className={`px-4 py-3 font-medium transition-all whitespace-nowrap text-sm ${
                activeTab === 'profile'
                  ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <User size={16} />
                <span className="hidden sm:inline">Profile</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('accounts')}
              className={`px-4 py-3 font-medium transition-all whitespace-nowrap text-sm ${
                activeTab === 'accounts'
                  ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Linkedin size={16} />
                <span className="hidden sm:inline">LinkedIn</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('ai')}
              className={`px-4 py-3 font-medium transition-all whitespace-nowrap text-sm ${
                activeTab === 'ai'
                  ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Brain size={16} />
                <span className="hidden sm:inline">AI Prefs</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('api')}
              className={`px-4 py-3 font-medium transition-all whitespace-nowrap text-sm ${
                activeTab === 'api'
                  ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Key size={16} />
                <span className="hidden sm:inline">API Key</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('knowledge')}
              className={`px-4 py-3 font-medium transition-all whitespace-nowrap text-sm ${
                activeTab === 'knowledge'
                  ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Brain size={16} />
                <span className="hidden sm:inline">Knowledge</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('mcp')}
              className={`px-4 py-3 font-medium transition-all whitespace-nowrap text-sm ${
                activeTab === 'mcp'
                  ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Sparkles size={16} />
                <span className="hidden sm:inline">MCP</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('security')}
              className={`px-4 py-3 font-medium transition-all whitespace-nowrap text-sm ${
                activeTab === 'security'
                  ? 'text-[#22AEAF] border-b-2 border-[#22AEAF]'
                  : 'text-[#74739E] dark:text-[#9493b8] hover:text-[#2B2B6F] dark:hover:text-white'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Shield size={16} />
                <span className="hidden sm:inline">Security</span>
              </div>
            </button>
          </div>
          {/* Scroll hint for mobile */}
          <div className="sm:hidden text-xs text-center text-[#74739E] dark:text-[#9493b8] mt-1 opacity-70">
            ← Swipe to see more tabs →
          </div>
        </div>

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            {/* Profile Picture Section */}
            <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
              <div className="flex items-center gap-3 mb-6">
                <Camera className="text-[#22AEAF]" size={24} />
                <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                  Profile Picture
                </h3>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6">
                {/* Avatar Display */}
                <div className="relative">
                  {avatar ? (
                    <img
                      src={avatar}
                      alt="Profile"
                      className="w-32 h-32 rounded-full object-cover border-4 border-[#22AEAF]/20"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-full bg-gradient-to-br from-[#22AEAF] to-[#1d9899] flex items-center justify-center text-white text-4xl font-bold">
                      {settings.name ? settings.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                  )}
                  {uploadingAvatar && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full">
                      <div className="loader" style={{ width: '32px', height: '32px', borderWidth: '3px' }}></div>
                    </div>
                  )}
                </div>

                {/* Avatar Actions */}
                <div className="flex-1 space-y-3">
                  <div>
                    <label
                      htmlFor="avatar-upload"
                      className={`inline-flex items-center gap-2 px-4 py-2 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all cursor-pointer ${
                        uploadingAvatar ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    >
                      <Upload size={18} />
                      <span>{avatar ? 'Change Picture' : 'Upload Picture'}</span>
                    </label>
                    <input
                      id="avatar-upload"
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
                      onChange={handleAvatarUpload}
                      disabled={uploadingAvatar}
                      className="hidden"
                    />
                  </div>

                  {avatar && (
                    <button
                      onClick={handleAvatarRemove}
                      disabled={removingAvatar}
                      className="inline-flex items-center gap-2 px-4 py-2 border-2 border-red-500 text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Trash2 size={18} />
                      <span>{removingAvatar ? 'Removing...' : 'Remove Picture'}</span>
                    </button>
                  )}

                  <p className="text-xs text-[#74739E] dark:text-[#9493b8]">
                    Recommended: Square image, at least 400x400px. Max file size: 5MB.
                    <br />
                    Supported formats: JPEG, PNG, WEBP, GIF
                  </p>
                </div>
              </div>
            </div>

            {/* Personal Information Section */}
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

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                    Country
                  </label>
                  <select
                    value={settings.country}
                    onChange={(e) => {
                      const newCountry = e.target.value;
                      setSettings({ 
                        ...settings, 
                        country: newCountry,
                        // Auto-set timezone based on country
                        timezone: newCountry && COUNTRY_TIMEZONES[newCountry] 
                          ? COUNTRY_TIMEZONES[newCountry][0] 
                          : settings.timezone || 'UTC'
                      });
                    }}
                    className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                  >
                    <option value="">Select your country</option>
                    {Object.keys(COUNTRY_TIMEZONES).sort().map((country) => (
                      <option key={country} value={country}>{country}</option>
                    ))}
                  </select>
                  <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                    Timezone will be auto-selected based on your country
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                    Timezone *
                  </label>
                  <select
                    value={settings.timezone}
                    onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                    className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                  >
                    <option value="">Select timezone</option>
                    <option value="UTC">UTC (Coordinated Universal Time)</option>
                    <optgroup label="Americas">
                      <option value="America/New_York">Eastern Time (ET) - New York</option>
                      <option value="America/Chicago">Central Time (CT) - Chicago</option>
                      <option value="America/Denver">Mountain Time (MT) - Denver</option>
                      <option value="America/Los_Angeles">Pacific Time (PT) - Los Angeles</option>
                      <option value="America/Toronto">Toronto, Canada</option>
                      <option value="America/Vancouver">Vancouver, Canada</option>
                      <option value="America/Mexico_City">Mexico City</option>
                      <option value="America/Sao_Paulo">São Paulo, Brazil</option>
                      <option value="America/Argentina/Buenos_Aires">Buenos Aires, Argentina</option>
                    </optgroup>
                    <optgroup label="Europe">
                      <option value="Europe/London">London, UK (GMT/BST)</option>
                      <option value="Europe/Dublin">Dublin, Ireland</option>
                      <option value="Europe/Paris">Paris, France (CET/CEST)</option>
                      <option value="Europe/Berlin">Berlin, Germany</option>
                      <option value="Europe/Madrid">Madrid, Spain</option>
                      <option value="Europe/Rome">Rome, Italy</option>
                      <option value="Europe/Amsterdam">Amsterdam, Netherlands</option>
                      <option value="Europe/Stockholm">Stockholm, Sweden</option>
                      <option value="Europe/Warsaw">Warsaw, Poland</option>
                      <option value="Europe/Moscow">Moscow, Russia</option>
                    </optgroup>
                    <optgroup label="Middle East">
                      <option value="Asia/Dubai">Dubai, UAE (GST)</option>
                      <option value="Asia/Riyadh">Riyadh, Saudi Arabia</option>
                      <option value="Asia/Tehran">Tehran, Iran</option>
                      <option value="Asia/Jerusalem">Jerusalem, Israel</option>
                      <option value="Europe/Istanbul">Istanbul, Turkey</option>
                    </optgroup>
                    <optgroup label="Asia">
                      <option value="Asia/Karachi">Karachi, Pakistan (PKT)</option>
                      <option value="Asia/Kolkata">Mumbai/Delhi, India (IST)</option>
                      <option value="Asia/Dhaka">Dhaka, Bangladesh</option>
                      <option value="Asia/Bangkok">Bangkok, Thailand</option>
                      <option value="Asia/Singapore">Singapore</option>
                      <option value="Asia/Jakarta">Jakarta, Indonesia</option>
                      <option value="Asia/Shanghai">Beijing/Shanghai, China</option>
                      <option value="Asia/Hong_Kong">Hong Kong</option>
                      <option value="Asia/Tokyo">Tokyo, Japan</option>
                      <option value="Asia/Seoul">Seoul, South Korea</option>
                      <option value="Asia/Manila">Manila, Philippines</option>
                    </optgroup>
                    <optgroup label="Australia & Pacific">
                      <option value="Australia/Sydney">Sydney, Australia (AEDT/AEST)</option>
                      <option value="Australia/Melbourne">Melbourne, Australia</option>
                      <option value="Australia/Brisbane">Brisbane, Australia</option>
                      <option value="Australia/Perth">Perth, Australia</option>
                      <option value="Pacific/Auckland">Auckland, New Zealand</option>
                    </optgroup>
                    <optgroup label="Africa">
                      <option value="Africa/Cairo">Cairo, Egypt</option>
                      <option value="Africa/Johannesburg">Johannesburg, South Africa</option>
                      <option value="Africa/Lagos">Lagos, Nigeria</option>
                      <option value="Africa/Nairobi">Nairobi, Kenya</option>
                    </optgroup>
                  </select>
                  <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                    Used for scheduling posts at the right time
                  </p>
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
          </div>
        )}

        {/* LinkedIn Accounts Tab */}
        {activeTab === 'accounts' && (
          <div className="space-y-6">
            {/* Header with Limit Info */}
            <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <Linkedin className="text-[#0a66c2]" size={24} />
                  <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                    Connected LinkedIn Accounts
                  </h3>
                </div>
                {accountLimit && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
                    <Shield size={16} className="text-[#0a66c2]" />
                    <span className="text-sm font-semibold text-[#0a66c2]">
                      {accountLimit.current} / {accountLimit.max} accounts
                    </span>
                  </div>
                )}
              </div>

              {/* Tier Info */}
              {accountLimit && (
                <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="text-[#0a66c2] flex-shrink-0 mt-0.5" size={20} />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-[#2B2B6F] dark:text-white mb-1">
                        Your Plan: <span className="capitalize">{accountLimit.tier}</span>
                      </p>
                      <p className="text-xs text-[#74739E] dark:text-[#9493b8]">
                        {accountLimit.canAddMore
                          ? `You can add ${accountLimit.max - accountLimit.current} more LinkedIn account(s).`
                          : `You've reached your limit. Upgrade to add more accounts.`}
                      </p>
                      {!accountLimit.canAddMore && (
                        <Link
                          href="/upgrade"
                          className="inline-flex items-center gap-1 mt-2 text-xs font-semibold text-[#22AEAF] hover:underline"
                        >
                          Upgrade Plan →
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Add Account Button */}
              {accountLimit?.canAddMore && (
                <div className="mb-6">
                  <button
                    onClick={() => window.location.href = '/api/auth/linkedin'}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#0a66c2] text-white rounded-lg hover:bg-[#004182] transition-all shadow-md hover:shadow-lg font-medium"
                  >
                    <Plus size={20} />
                    <span>Add LinkedIn Account</span>
                  </button>
                  <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-2">
                    Connect another LinkedIn account to post from multiple profiles
                  </p>
                </div>
              )}

              {/* Loading State */}
              {loadingAccounts && (
                <div className="py-12 text-center">
                  <div className="loader mx-auto mb-4" style={{ width: '40px', height: '40px', borderWidth: '4px' }}></div>
                  <p className="text-sm text-[#74739E] dark:text-[#9493b8]">Loading accounts...</p>
                </div>
              )}

              {/* Accounts List */}
              {!loadingAccounts && linkedInAccounts.length === 0 && (
                <div className="py-12 text-center">
                  <Linkedin className="w-16 h-16 text-[#74739E]/30 dark:text-[#9493b8]/30 mx-auto mb-4" />
                  <h4 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">
                    No LinkedIn Accounts Connected
                  </h4>
                  <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-6">
                    Connect your LinkedIn account to start posting directly from HookedIn
                  </p>
                  <button
                    onClick={() => window.location.href = '/api/auth/linkedin'}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#0a66c2] text-white rounded-lg hover:bg-[#004182] transition-all shadow-md"
                  >
                    <Linkedin size={20} />
                    <span>Connect LinkedIn Account</span>
                  </button>
                </div>
              )}

              {!loadingAccounts && linkedInAccounts.length > 0 && (
                <div className="space-y-4">
                  {linkedInAccounts.map((account) => (
                    <div
                      key={account.id}
                      className={`p-6 rounded-xl border-2 transition-all ${
                        account.isPrimary
                          ? 'border-[#22AEAF] bg-[#22AEAF]/5'
                          : 'border-[#74739E]/20 hover:border-[#22AEAF]/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        {/* Account Info */}
                        <div className="flex items-center gap-4 flex-1">
                          {account.avatar ? (
                            <img
                              src={account.avatar}
                              alt={account.name}
                              className="w-16 h-16 rounded-full object-cover border-2 border-[#0a66c2]"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-full bg-[#0a66c2] flex items-center justify-center text-white text-xl font-bold">
                              {account.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="text-lg font-bold text-[#2B2B6F] dark:text-white truncate">
                                {account.name}
                              </h4>
                              {account.isPrimary && (
                                <span className="flex items-center gap-1 px-2 py-1 bg-[#22AEAF] text-white text-xs font-bold rounded-full">
                                  <Star size={12} fill="currentColor" />
                                  <span>Primary</span>
                                </span>
                              )}
                              {!account.isActive && (
                                <span className="px-2 py-1 bg-red-100 dark:bg-red-950/30 text-red-600 text-xs font-bold rounded-full">
                                  Inactive
                                </span>
                              )}
                            </div>
                            {account.email && (
                              <p className="text-sm text-[#74739E] dark:text-[#9493b8] truncate">
                                {account.email}
                              </p>
                            )}
                            <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                              Connected: {new Date(account.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col gap-2">
                          {!account.isPrimary && (
                            <button
                              onClick={() => handleSetPrimary(account.id)}
                              className="flex items-center gap-1 px-3 py-1.5 text-xs border-2 border-[#22AEAF] text-[#22AEAF] rounded-lg hover:bg-[#22AEAF]/10 transition-all whitespace-nowrap"
                            >
                              <Star size={14} />
                              <span>Set Primary</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteAccount(account.id, account.name)}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs border-2 border-red-500 text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-all whitespace-nowrap"
                          >
                            <Trash2 size={14} />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Info Card */}
            <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 rounded-xl p-6 border border-purple-200 dark:border-purple-800">
              <div className="flex items-start gap-3">
                <AlertCircle className="text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" size={20} />
                <div>
                  <h4 className="text-sm font-semibold text-purple-900 dark:text-purple-200 mb-2">
                    How LinkedIn Accounts Work
                  </h4>
                  <ul className="text-xs text-purple-800 dark:text-purple-300 space-y-1.5">
                    <li>• <strong>Primary Account:</strong> Default account for posting</li>
                    <li>• <strong>Multiple Accounts:</strong> Switch between accounts when creating posts</li>
                    <li>• <strong>Account Limits:</strong> Based on your subscription tier (Free: 1, Starter: 2, Pro: 5, Business: 10)</li>
                    <li>• <strong>Security:</strong> All tokens are encrypted and stored securely</li>
                  </ul>
                </div>
              </div>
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

        {/* MCP API Keys Tab */}
        {activeTab === 'mcp' && (
          <div className="space-y-6">
            {/* Header Section */}
            <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <Sparkles className="text-[#22AEAF]" size={24} />
                  <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                    MCP API Keys
                  </h3>
                </div>
                <a
                  href="/mcp"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0a66c2] hover:bg-[#004182] text-white text-sm font-semibold transition-colors"
                >
                  <ExternalLink size={16} />
                  <span>View MCP Integration Guide</span>
                </a>
              </div>

              <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/20 dark:to-purple-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <div className="flex items-start gap-3">
                  <AlertCircle className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" size={20} />
                  <div>
                    <p className="text-sm font-semibold text-[#2B2B6F] dark:text-white mb-2">
                      What are MCP API Keys?
                    </p>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                      MCP (Model Context Protocol) API keys allow AI agents and external tools to access HookedIn on your behalf. 
                      Generate keys to integrate HookedIn with Kiro, Claude Desktop, or custom MCP clients.
                    </p>
                  </div>
                </div>
              </div>

              {/* Create New Key Form */}
              {generatedKey ? (
                <div className="mb-6 p-6 bg-green-50 dark:bg-green-950/20 border-2 border-green-500 rounded-lg">
                  <div className="flex items-start gap-3 mb-4">
                    <CheckCircle className="text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" size={24} />
                    <div className="flex-1">
                      <h4 className="text-lg font-bold text-green-900 dark:text-green-200 mb-2">
                        API Key Created Successfully!
                      </h4>
                      <p className="text-sm text-green-800 dark:text-green-300 mb-4">
                        Save this key now - you won't be able to see it again!
                      </p>
                      
                      <div className="bg-white dark:bg-[#1a1a2e] p-4 rounded-lg border border-green-300 dark:border-green-700">
                        <code className="text-sm text-[#2B2B6F] dark:text-white font-mono break-all">
                          {generatedKey}
                        </code>
                      </div>

                      <div className="flex gap-3 mt-4">
                        <button
                          onClick={() => copyToClipboard(generatedKey)}
                          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all font-medium"
                        >
                          <Key size={16} />
                          <span>Copy Key</span>
                        </button>
                        <button
                          onClick={() => setGeneratedKey(null)}
                          className="px-4 py-2 border-2 border-green-600 text-green-600 rounded-lg hover:bg-green-50 dark:hover:bg-green-950/30 transition-all font-medium"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mb-6 p-6 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg border border-[#74739E]/20">
                  <h4 className="font-semibold text-[#2B2B6F] dark:text-white mb-4">
                    Create New API Key
                  </h4>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                        Key Name *
                      </label>
                      <input
                        type="text"
                        value={newKeyName}
                        onChange={(e) => setNewKeyName(e.target.value)}
                        placeholder="e.g., Kiro Desktop, Production Server, Claude Desktop"
                        className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                        maxLength={100}
                      />
                      <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                        A descriptive name to help you identify where this key is used
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                        Expiration (Optional)
                      </label>
                      <input
                        type="number"
                        value={newKeyExpireDays}
                        onChange={(e) => setNewKeyExpireDays(e.target.value ? parseInt(e.target.value) : '')}
                        placeholder="Days until expiration (leave empty for no expiration)"
                        min="1"
                        max="365"
                        className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                      />
                      <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                        Set an expiration date for added security (1-365 days)
                      </p>
                    </div>

                    <button
                      onClick={handleCreateMcpKey}
                      disabled={creatingMcpKey || !newKeyName.trim()}
                      className="w-full px-6 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {creatingMcpKey ? (
                        <>
                          <div className="loader" style={{ width: '20px', height: '20px', borderWidth: '2px' }}></div>
                          <span>Creating...</span>
                        </>
                      ) : (
                        <>
                          <Plus size={20} />
                          <span>Generate API Key</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Existing Keys List */}
            <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
              <h3 className="text-lg font-bold text-[#2B2B6F] dark:text-white mb-6">
                Your API Keys
              </h3>

              {loadingMcpKeys && (
                <div className="py-12 text-center">
                  <div className="loader mx-auto mb-4" style={{ width: '40px', height: '40px', borderWidth: '4px' }}></div>
                  <p className="text-sm text-[#74739E] dark:text-[#9493b8]">Loading API keys...</p>
                </div>
              )}

              {!loadingMcpKeys && mcpApiKeys.length === 0 && (
                <div className="py-12 text-center">
                  <Key className="w-16 h-16 text-[#74739E]/30 dark:text-[#9493b8]/30 mx-auto mb-4" />
                  <h4 className="text-lg font-semibold text-[#2B2B6F] dark:text-white mb-2">
                    No API Keys Yet
                  </h4>
                  <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                    Create your first MCP API key to start integrating with AI agents
                  </p>
                </div>
              )}

              {!loadingMcpKeys && mcpApiKeys.length > 0 && (
                <div className="space-y-4">
                  {mcpApiKeys.map((key) => (
                    <div
                      key={key.id}
                      className={`p-6 rounded-xl border-2 transition-all ${
                        key.isActive
                          ? 'border-[#74739E]/20 hover:border-[#22AEAF]/50'
                          : 'border-red-200 dark:border-red-800 bg-red-50/30 dark:bg-red-950/10'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="text-lg font-bold text-[#2B2B6F] dark:text-white truncate">
                              {key.keyName}
                            </h4>
                            {!key.isActive && (
                              <span className="px-2 py-1 bg-red-100 dark:bg-red-950/30 text-red-600 text-xs font-bold rounded-full">
                                Revoked
                              </span>
                            )}
                            {key.expiresAt && new Date(key.expiresAt) < new Date() && (
                              <span className="px-2 py-1 bg-orange-100 dark:bg-orange-950/30 text-orange-600 text-xs font-bold rounded-full">
                                Expired
                              </span>
                            )}
                          </div>

                          <div className="space-y-1 text-sm text-[#74739E] dark:text-[#9493b8]">
                            <p>
                              <span className="font-medium">Key:</span>{' '}
                              <code className="bg-[#F8F9FA] dark:bg-[#1a1a2e] px-2 py-1 rounded font-mono text-xs">
                                {key.keyPrefix}••••••••••••••••••••
                              </code>
                            </p>
                            <p>
                              <span className="font-medium">Created:</span> {formatDate(key.createdAt)}
                            </p>
                            <p>
                              <span className="font-medium">Last Used:</span> {formatDate(key.lastUsedAt)}
                            </p>
                            {key.expiresAt && (
                              <p>
                                <span className="font-medium">Expires:</span> {formatDate(key.expiresAt)}
                              </p>
                            )}
                          </div>
                        </div>

                        {key.isActive && (
                          <button
                            onClick={() => handleRevokeMcpKey(key.id, key.keyName)}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs border-2 border-red-500 text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-all whitespace-nowrap"
                          >
                            <Trash2 size={14} />
                            <span>Revoke</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Usage Guide */}
            <div className="bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-indigo-950/20 dark:to-blue-950/20 rounded-xl p-6 border border-indigo-200 dark:border-indigo-800">
              <div className="flex items-start gap-3">
                <AlertCircle className="text-indigo-600 dark:text-indigo-400 flex-shrink-0 mt-0.5" size={20} />
                <div>
                  <h4 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200 mb-2">
                    How to Use Your MCP API Key
                  </h4>
                  <div className="text-xs text-indigo-800 dark:text-indigo-300 space-y-2">
                    <p><strong>1. Copy your API key</strong> (shown once during creation)</p>
                    <p><strong>2. Add to your MCP configuration</strong> (e.g., mcp.json):</p>
                    <pre className="bg-white dark:bg-[#1a1a2e] p-3 rounded-lg mt-2 overflow-x-auto">
{`{
  "mcpServers": {
    "hookedin": {
      "url": "${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/api/mcp",
      "headers": {
        "X-API-Key": "your_api_key_here"
      }
    }
  }
}`}</pre>
                    <p className="mt-2"><strong>3. Test the connection</strong> from your MCP client</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Knowledge Base Tab */}
        {activeTab === 'knowledge' && (
          <div className="space-y-6">
            {/* Header Section */}
            <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
              <div className="flex items-center gap-3 mb-6">
                <Brain className="text-[#22AEAF]" size={24} />
                <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                  Your Knowledge Base
                </h3>
              </div>

              <div className="mb-6 p-4 bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/20 dark:to-indigo-950/20 rounded-lg border border-purple-200 dark:border-purple-800">
                <div className="flex items-start gap-3">
                  <AlertCircle className="text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" size={20} />
                  <div>
                    <p className="text-sm font-semibold text-[#2B2B6F] dark:text-white mb-2">
                      What is the Knowledge Base?
                    </p>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                      Your Knowledge Base stores your content ideas, successful post patterns, and expertise topics. 
                      The AI uses this information to generate better, more personalized content that matches your voice and style.
                    </p>
                  </div>
                </div>
              </div>

              {/* Knowledge Graph Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/30 dark:to-blue-900/30 rounded-lg border border-blue-200 dark:border-blue-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-blue-900 dark:text-blue-200">Content Ideas</span>
                    <Sparkles className="text-blue-600 dark:text-blue-400" size={20} />
                  </div>
                  <div className="text-3xl font-bold text-blue-900 dark:text-blue-100">
                    {/* Will be populated from API */}
                    0
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/30 dark:to-green-900/30 rounded-lg border border-green-200 dark:border-green-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-green-900 dark:text-green-200">Total Posts</span>
                    <Star className="text-green-600 dark:text-green-400" size={20} />
                  </div>
                  <div className="text-3xl font-bold text-green-900 dark:text-green-100">
                    {/* Will be populated from API */}
                    0
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/30 dark:to-purple-900/30 rounded-lg border border-purple-200 dark:border-purple-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-purple-900 dark:text-purple-200">Key Topics</span>
                    <Target className="text-purple-600 dark:text-purple-400" size={20} />
                  </div>
                  <div className="text-3xl font-bold text-purple-900 dark:text-purple-100">
                    {settings.keyTopics?.split(',').filter(Boolean).length || 0}
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/ideas"
                  className="flex items-center gap-2 px-6 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium"
                >
                  <Plus size={20} />
                  <span>Add New Idea</span>
                </Link>
                <Link
                  href="/ideas"
                  className="flex items-center gap-2 px-6 py-3 border-2 border-[#22AEAF] text-[#22AEAF] rounded-lg hover:bg-[#22AEAF] hover:text-white transition-all font-medium"
                >
                  <Edit3 size={20} />
                  <span>Manage Ideas</span>
                </Link>
              </div>
            </div>

            {/* Profile Data That Feeds AI */}
            <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
              <h3 className="text-lg font-bold text-[#2B2B6F] dark:text-white mb-6">
                AI Context Data
              </h3>
              <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-6">
                This information from your profile is used by AI to understand your expertise and generate relevant content.
              </p>

              <div className="space-y-4">
                {/* Personality Type */}
                <div className="p-4 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <User className="text-[#22AEAF]" size={18} />
                    <span className="font-semibold text-[#2B2B6F] dark:text-white">Personality Type</span>
                  </div>
                  <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                    {settings.personality ? (
                      PERSONALITIES.find(p => p.value === settings.personality)?.label || settings.personality
                    ) : (
                      <span className="text-orange-600">Not set - Update in AI Preferences tab</span>
                    )}
                  </p>
                </div>

                {/* Bio */}
                {settings.bio && (
                  <div className="p-4 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <MessageSquare className="text-[#22AEAF]" size={18} />
                      <span className="font-semibold text-[#2B2B6F] dark:text-white">Professional Bio</span>
                    </div>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                      {settings.bio}
                    </p>
                  </div>
                )}

                {/* Expertise */}
                {settings.expertise && (
                  <div className="p-4 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Star className="text-[#22AEAF]" size={18} />
                      <span className="font-semibold text-[#2B2B6F] dark:text-white">Areas of Expertise</span>
                    </div>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                      {settings.expertise}
                    </p>
                  </div>
                )}

                {/* Key Topics */}
                {settings.keyTopics && (
                  <div className="p-4 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Target className="text-[#22AEAF]" size={18} />
                      <span className="font-semibold text-[#2B2B6F] dark:text-white">Key Topics</span>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {settings.keyTopics.split(',').filter(Boolean).map((topic, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 bg-[#22AEAF]/10 text-[#22AEAF] text-xs font-medium rounded-full border border-[#22AEAF]/30"
                        >
                          {topic.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Target Audience */}
                {settings.targetAudience && (
                  <div className="p-4 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Target className="text-[#22AEAF]" size={18} />
                      <span className="font-semibold text-[#2B2B6F] dark:text-white">Target Audience</span>
                    </div>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                      {settings.targetAudience}
                    </p>
                  </div>
                )}

                {/* Writing Style */}
                {settings.writingStyle && (
                  <div className="p-4 bg-[#F8F9FA] dark:bg-[#1a1a2e] rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Edit3 className="text-[#22AEAF]" size={18} />
                      <span className="font-semibold text-[#2B2B6F] dark:text-white">Writing Style</span>
                    </div>
                    <p className="text-sm text-[#74739E] dark:text-[#9493b8]">
                      {settings.writingStyle}
                    </p>
                  </div>
                )}
              </div>

              {/* CTA if no data */}
              {!settings.personality && !settings.bio && !settings.expertise && (
                <div className="mt-6 p-6 bg-gradient-to-r from-orange-50 to-red-50 dark:from-orange-950/20 dark:to-red-950/20 rounded-lg border border-orange-200 dark:border-orange-800">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="text-sm font-semibold text-orange-900 dark:text-orange-200 mb-2">
                        Complete Your AI Profile
                      </h4>
                      <p className="text-sm text-orange-800 dark:text-orange-300 mb-4">
                        Add your personality type, bio, and expertise in the AI Preferences tab to help the AI generate better content.
                      </p>
                      <button
                        onClick={() => setActiveTab('ai')}
                        className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-all font-medium text-sm"
                      >
                        Go to AI Preferences →
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* How Knowledge Base Improves Content */}
            <div className="bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/20 dark:to-indigo-950/20 rounded-xl p-6 border border-purple-200 dark:border-purple-800">
              <h4 className="text-lg font-bold text-purple-900 dark:text-purple-200 mb-4">
                How This Improves Your Content
              </h4>
              <div className="space-y-3 text-sm text-purple-800 dark:text-purple-300">
                <div className="flex items-start gap-3">
                  <CheckCircle className="text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" size={18} />
                  <p><strong>Personalized Voice:</strong> AI learns your writing style and tone from your profile and past posts</p>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle className="text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" size={18} />
                  <p><strong>Relevant Topics:</strong> Generate content based on your areas of expertise and key topics</p>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle className="text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" size={18} />
                  <p><strong>Audience Targeting:</strong> Content tailored to your specific target audience</p>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle className="text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" size={18} />
                  <p><strong>Idea Repository:</strong> Never run out of content - AI can expand your saved ideas into full posts</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Security & Authentication Tab */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            {/* Authentication Methods Section */}
            <div className="bg-white dark:bg-[#252540] rounded-xl p-8 shadow-lg">
              <div className="flex items-center gap-3 mb-6">
                <Shield className="text-[#22AEAF]" size={24} />
                <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
                  Authentication Methods
                </h3>
              </div>

              <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-6">
                Configure how you can sign in to your HookedIn account. You can enable multiple authentication methods for added flexibility.
              </p>

              <div className="space-y-4">
                {/* Email/Password Auth */}
                <div className="p-6 border-2 border-[#E8E8F5] dark:border-[#3a3a5a] rounded-lg hover:border-[#22AEAF]/30 transition-all">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <Key className="text-[#22AEAF]" size={20} />
                        <h4 className="font-semibold text-[#2B2B6F] dark:text-white">
                          Email & Password
                        </h4>
                        {hasPassword ? (
                          <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 rounded">
                            Active
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs font-medium bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300 rounded">
                            Not Set
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-3">
                        Sign in using your email address and password. This is the traditional authentication method.
                      </p>
                      {hasPassword ? (
                        <div className="flex items-center gap-2 text-sm">
                          <CheckCircle className="text-green-500" size={16} />
                          <span className="text-[#74739E] dark:text-[#9493b8]">
                            Password authentication enabled
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-sm">
                          <AlertCircle className="text-orange-500" size={16} />
                          <span className="text-[#74739E] dark:text-[#9493b8]">
                            You signed up with LinkedIn/GitHub - no password set
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-[#E8E8F5] dark:border-[#3a3a5a]">
                    {hasPassword ? (
                      <>
                        <p className="text-xs text-[#74739E] dark:text-[#9493b8] mb-2">
                          Need to change your password? Use the forgot password flow to receive a secure reset link via email.
                        </p>
                        <Link
                          href="/forgot-password"
                          className="text-sm text-[#22AEAF] hover:text-[#1d9899] font-medium"
                        >
                          Reset Password via Email →
                        </Link>
                      </>
                    ) : (
                      <>
                        {!showPasswordForm ? (
                          <>
                            <p className="text-xs text-[#74739E] dark:text-[#9493b8] mb-3">
                              You currently use OAuth to login. Add a password as an alternative login method.
                            </p>
                            <button
                              onClick={() => setShowPasswordForm(true)}
                              className="inline-flex items-center gap-2 px-4 py-2 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all font-medium text-sm"
                            >
                              <Key size={16} />
                              <span>Set Up Password</span>
                            </button>
                          </>
                        ) : (
                          <form onSubmit={handleSetPassword} className="space-y-4">
                            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 mb-4">
                              <p className="text-xs text-blue-900 dark:text-blue-300">
                                <strong>Create a password</strong> to enable email + password login as an alternative to OAuth.
                              </p>
                            </div>

                            {passwordError && (
                              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 px-3 py-2 rounded-lg text-sm">
                                {passwordError}
                              </div>
                            )}

                            {passwordSuccess && (
                              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 px-3 py-2 rounded-lg text-sm">
                                {passwordSuccess}
                              </div>
                            )}

                            <div>
                              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-1">
                                New Password
                              </label>
                              <input
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-[#0f1629] border border-[#E8E8F5] dark:border-[#3a3a5a] rounded-lg focus:outline-none focus:border-[#22AEAF] text-[#2B2B6F] dark:text-white text-sm"
                                placeholder="Enter new password (min 8 characters)"
                                required
                                minLength={8}
                                disabled={settingPassword}
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-1">
                                Confirm Password
                              </label>
                              <input
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-[#0f1629] border border-[#E8E8F5] dark:border-[#3a3a5a] rounded-lg focus:outline-none focus:border-[#22AEAF] text-[#2B2B6F] dark:text-white text-sm"
                                placeholder="Confirm your password"
                                required
                                minLength={8}
                                disabled={settingPassword}
                              />
                            </div>

                            <div className="flex gap-2">
                              <button
                                type="submit"
                                disabled={settingPassword}
                                className="flex-1 px-4 py-2 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {settingPassword ? 'Setting Password...' : 'Set Password'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowPasswordForm(false);
                                  setNewPassword('');
                                  setConfirmPassword('');
                                  setPasswordError('');
                                }}
                                disabled={settingPassword}
                                className="px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-all font-medium text-sm"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* LinkedIn OAuth */}
                <div className="p-6 border-2 border-[#E8E8F5] dark:border-[#3a3a5a] rounded-lg hover:border-[#22AEAF]/30 transition-all">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <Linkedin className="text-[#0077B5]" size={20} />
                        <h4 className="font-semibold text-[#2B2B6F] dark:text-white">
                          Continue with LinkedIn
                        </h4>
                        {linkedInAccounts.length > 0 ? (
                          <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 rounded">
                            Connected
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 rounded">
                            Not Connected
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-3">
                        Sign in with your LinkedIn account for seamless integration and posting capabilities.
                      </p>
                      {linkedInAccounts.length > 0 ? (
                        <div className="flex items-center gap-2 text-sm">
                          <CheckCircle className="text-green-500" size={16} />
                          <span className="text-[#74739E] dark:text-[#9493b8]">
                            {linkedInAccounts.length} LinkedIn account(s) connected
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-sm">
                          <AlertCircle className="text-orange-500" size={16} />
                          <span className="text-[#74739E] dark:text-[#9493b8]">
                            Connect LinkedIn to post directly from HookedIn
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-[#E8E8F5] dark:border-[#3a3a5a]">
                    {linkedInAccounts.length > 0 ? (
                      <button
                        onClick={() => setActiveTab('accounts')}
                        className="text-sm text-[#22AEAF] hover:text-[#1d9899] font-medium"
                      >
                        Manage LinkedIn Accounts →
                      </button>
                    ) : (
                      <a
                        href="/api/auth/linkedin"
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[#0077B5] text-white rounded-lg hover:bg-[#006399] transition-all font-medium text-sm"
                      >
                        <Linkedin size={18} />
                        <span>Connect LinkedIn Account</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* GitHub OAuth */}
                <div className="p-6 border-2 border-[#E8E8F5] dark:border-[#3a3a5a] rounded-lg hover:border-[#22AEAF]/30 transition-all">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                        </svg>
                        <h4 className="font-semibold text-[#2B2B6F] dark:text-white">
                          Continue with GitHub
                        </h4>
                        {githubConnected ? (
                          <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 rounded">
                            Connected
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 rounded">
                            Not Connected
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#74739E] dark:text-[#9493b8] mb-3">
                        Sign in with your GitHub account for quick access. Perfect for developers.
                      </p>
                      {githubConnected ? (
                        <div className="flex items-center gap-2 text-sm">
                          <CheckCircle className="text-green-500" size={16} />
                          <span className="text-[#74739E] dark:text-[#9493b8]">
                            GitHub account connected
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-sm">
                          <AlertCircle className="text-orange-500" size={16} />
                          <span className="text-[#74739E] dark:text-[#9493b8]">
                            Connect GitHub for alternative login method
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-[#E8E8F5] dark:border-[#3a3a5a]">
                    {githubConnected ? (
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => {
                            if (confirm('Are you sure you want to disconnect your GitHub account? You can still use email/password to login.')) {
                              setMessage({ type: 'error', text: 'GitHub disconnect feature coming soon' });
                            }
                          }}
                          className="text-sm text-red-500 hover:text-red-600 font-medium"
                        >
                          Disconnect GitHub
                        </button>
                        <span className="text-xs text-[#74739E] dark:text-[#9493b8]">
                          • Email/password login will still work
                        </span>
                      </div>
                    ) : (
                      <a
                        href="/api/auth/github"
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[#24292e] text-white rounded-lg hover:bg-[#1b1f23] transition-all font-medium text-sm"
                      >
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                        </svg>
                        <span>Connect GitHub Account</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Security Recommendations */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 rounded-xl p-6 border border-blue-200 dark:border-blue-800">
              <h4 className="text-lg font-bold text-blue-900 dark:text-blue-200 mb-4 flex items-center gap-2">
                <Shield className="text-blue-600 dark:text-blue-400" size={20} />
                Security Best Practices
              </h4>
              <div className="space-y-3 text-sm text-blue-800 dark:text-blue-300">
                <div className="flex items-start gap-3">
                  <CheckCircle className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" size={18} />
                  <p><strong>Use strong passwords:</strong> Combine uppercase, lowercase, numbers, and special characters</p>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" size={18} />
                  <p><strong>Enable multiple auth methods:</strong> Connect LinkedIn for added security and convenience</p>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" size={18} />
                  <p><strong>Keep API keys secure:</strong> Never share your Gemini API keys or MCP keys publicly</p>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" size={18} />
                  <p><strong>Regular reviews:</strong> Check your connected accounts and revoke unused API keys</p>
                </div>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    </DashboardLayout>
  );
}
