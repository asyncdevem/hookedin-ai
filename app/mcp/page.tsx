'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { 
  Bot, 
  Terminal, 
  Copy, 
  Check, 
  Sparkles, 
  Code2, 
  Share2, 
  Layers, 
  Type, 
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Key,
  Plus,
  Trash2,
  ArrowRight,
  AlertCircle
} from 'lucide-react';

interface McpApiKey {
  id: string;
  keyName: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export default function MCPPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'claude' | 'cursor' | 'antigravity' | 'windsurf'>('claude');
  const [copied, setCopied] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState<string>('YOUR_HOOKEDIN_API_KEY');
  const [origin, setOrigin] = useState<string>('http://localhost:3000');
  const [mcpApiKeys, setMcpApiKeys] = useState<McpApiKey[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
      const userStr = localStorage.getItem('user');
      const token = localStorage.getItem('token');
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          if (user.apiKey) setApiKey(user.apiKey);
        } catch {}
      }
      if (token) {
        fetchMcpApiKeys(token);
      }
    }
  }, []);

  const fetchMcpApiKeys = async (token: string) => {
    setLoadingKeys(true);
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
      setLoadingKeys(false);
    }
  };

  const createMcpApiKey = async () => {
    if (!newKeyName.trim()) {
      setMessage({ type: 'error', text: 'Please enter a key name' });
      return;
    }

    setCreatingKey(true);
    setMessage(null);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch('/api/user/mcp-api-keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newKeyName,
          expiresInDays: null, // Never expires
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setGeneratedKey(data.apiKey.key);
        setMessage({ type: 'success', text: 'API key created successfully! Copy it now - you won\'t see it again.' });
        setNewKeyName('');
        fetchMcpApiKeys(token!);
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to create API key' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to create API key' });
    } finally {
      setCreatingKey(false);
    }
  };

  const revokeMcpApiKey = async (keyId: string) => {
    if (!confirm('Are you sure you want to revoke this API key? You can permanently delete it later.')) {
      return;
    }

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

  const deleteMcpApiKey = async (keyId: string) => {
    if (!confirm('Are you sure you want to PERMANENTLY DELETE this API key? This action cannot be undone.')) {
      return;
    }

    const token = localStorage.getItem('token');
    setMessage(null);

    try {
      const res = await fetch(`/api/user/mcp-api-keys?keyId=${keyId}&permanent=true`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'API key deleted permanently!' });
        fetchMcpApiKeys(token!);
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.error || 'Failed to delete API key' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to delete API key' });
    }
  };

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const claudeConfig = JSON.stringify({
    mcpServers: {
      hookedin: {
        command: "npx",
        args: [
          "-y",
          "mcp-remote-client",
          `${origin}/api/mcp`,
          "--header",
          `X-API-Key: ${mcpApiKeys.length > 0 ? mcpApiKeys[0].keyPrefix + '...' : apiKey}`
        ]
      }
    }
  }, null, 2);

  const cursorConfig = JSON.stringify({
    mcpServers: {
      hookedin: {
        url: `${origin}/api/mcp`,
        headers: {
          "X-API-Key": mcpApiKeys.length > 0 ? mcpApiKeys[0].keyPrefix + '...' : apiKey
        }
      }
    }
  }, null, 2);

  const antigravityConfig = JSON.stringify({
    mcpServers: {
      hookedin: {
        serverUrl: `${origin}/api/mcp`,
        headers: {
          "X-API-Key": mcpApiKeys.length > 0 ? mcpApiKeys[0].keyPrefix + '...' : apiKey
        }
      }
    }
  }, null, 2);

  const windsurfConfig = JSON.stringify({
    mcpServers: {
      hookedin: {
        endpoint: `${origin}/api/mcp`,
        headers: {
          "X-API-Key": mcpApiKeys.length > 0 ? mcpApiKeys[0].keyPrefix + '...' : apiKey
        }
      }
    }
  }, null, 2);

  const toolCategories = [
    {
      category: 'Content Generation',
      tools: [
        {
          name: 'generate_linkedin_post',
          desc: 'Generate viral hooks, breakdowns, and high-converting stories optimized for LinkedIn algorithm reach.',
          icon: Sparkles,
        },
        {
          name: 'generate_from_idea',
          desc: 'Convert a raw idea or bullet points into a full, well-structured LinkedIn post using AI and your knowledge graph.',
          icon: Sparkles,
        },
        {
          name: 'generate_post_variations',
          desc: 'Create multiple variations of a successful post for A/B testing or repurposing.',
          icon: Sparkles,
        },
        {
          name: 'refine_post',
          desc: 'Improve a draft post using analytics insights and your successful patterns.',
          icon: Sparkles,
        },
      ]
    },
    {
      category: 'Formatting & Publishing',
      tools: [
        {
          name: 'format_linkedin_post',
          desc: 'Apply Unicode bold, italics, spacing, and structured bullets that render cleanly in LinkedIn feed.',
          icon: Type,
        },
        {
          name: 'publish_to_linkedin',
          desc: 'Publish posts directly to your connected personal LinkedIn profile in 1 automated step.',
          icon: Share2,
        },
      ]
    },
    {
      category: 'Draft Management',
      tools: [
        {
          name: 'list_user_drafts',
          desc: 'Fetch draft posts and content archives from your HookedIn account into your agent context.',
          icon: Layers,
        },
        {
          name: 'create_draft_post',
          desc: 'Save generated posts directly to your HookedIn dashboard archive with title and media metadata.',
          icon: Code2,
        },
        {
          name: 'update_draft',
          desc: 'Edit an existing draft (title, content, type, tone).',
          icon: Code2,
        },
      ]
    },
    {
      category: 'Knowledge & Context',
      tools: [
        {
          name: 'get_user_context',
          desc: 'Get complete user context including knowledge graph, content patterns, preferences, and posting schedule.',
          icon: CheckCircle2,
        },
        {
          name: 'add_content_idea',
          desc: 'Add a new content idea or theme to your knowledge graph with optional scheduling.',
          icon: CheckCircle2,
        },
        {
          name: 'search_user_knowledge',
          desc: 'Search through your past posts, ideas, and successful content to find relevant material.',
          icon: CheckCircle2,
        },
      ]
    },
    {
      category: 'Analytics & Insights',
      tools: [
        {
          name: 'get_post_analytics',
          desc: 'Get detailed engagement metrics for a specific published post.',
          icon: ShieldCheck,
        },
        {
          name: 'get_best_posts',
          desc: 'Get your top performing posts with analysis and insights.',
          icon: ShieldCheck,
        },
        {
          name: 'get_content_insights',
          desc: 'Get comprehensive analytics: posting patterns, best topics, optimal times, recommendations.',
          icon: ShieldCheck,
        },
      ]
    },
    {
      category: 'Scheduling & Planning',
      tools: [
        {
          name: 'get_content_calendar',
          desc: 'View your content calendar with scheduled posts and ideas.',
          icon: Bot,
        },
        {
          name: 'create_content_plan',
          desc: 'Generate a strategic content plan for X days based on your knowledge graph and performance data.',
          icon: Bot,
        },
        {
          name: 'schedule_post',
          desc: 'Schedule a post for future publishing with optimal time suggestions.',
          icon: Bot,
        },
        {
          name: 'update_scheduled_post',
          desc: 'Edit a scheduled post content or reschedule it.',
          icon: Bot,
        },
      ]
    },
    {
      category: 'Account Management',
      tools: [
        {
          name: 'list_linkedin_accounts',
          desc: 'Get all connected LinkedIn accounts with their status, limits, and recommendations.',
          icon: ExternalLink,
        },
      ]
    },
  ];

  const totalTools = toolCategories.reduce((sum, cat) => sum + cat.tools.length, 0);

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        <div className="max-w-6xl mx-auto space-y-10">
          {/* Header Banner */}
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[#0a66c2] text-xs font-semibold">
              <Bot className="w-3.5 h-3.5" />
              <span>Model Context Protocol (MCP) Powered</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
              Connect HookedIn to your favorite <span className="text-[#0a66c2]">AI Agents</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
              Use HookedIn natively inside <strong>Claude Desktop</strong>, <strong>Cursor</strong>, <strong>Antigravity IDE</strong>, and <strong>Windsurf</strong> via the Model Context Protocol standard.
            </p>
          </div>

          {/* Endpoint Status Card */}
          <div className="bg-white dark:bg-[#161f30] rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0a66c2] flex items-center justify-center">
                <Terminal className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">Live MCP Endpoint:</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                    ONLINE
                  </span>
                </div>
                <code className="text-xs text-[#0a66c2] font-mono select-all">
                  {origin}/api/mcp
                </code>
              </div>
            </div>

            <button
              onClick={() => handleCopy('endpoint', `${origin}/api/mcp`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
            >
              {copied === 'endpoint' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied === 'endpoint' ? 'Copied URL!' : 'Copy Endpoint'}</span>
            </button>
          </div>

          {/* Tools Grid */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Exposed MCP Tools</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  These {totalTools} tools are automatically registered in any connected AI environment.
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {totalTools} Tools
              </span>
            </div>

            {toolCategories.map((category) => (
              <div key={category.category} className="space-y-3">
                <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <span className="w-1 h-4 bg-[#0a66c2] rounded-full"></span>
                  {category.category}
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {category.tools.map((tool) => {
                    const Icon = tool.icon;
                    return (
                      <div
                        key={tool.name}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] shadow-xs space-y-2 hover:border-[#0a66c2] dark:hover:border-[#0a66c2] transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0a66c2] flex items-center justify-center">
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <code className="text-xs font-bold font-mono text-slate-900 dark:text-white truncate">
                            {tool.name}
                          </code>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {tool.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* API Key Management Section */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 rounded-xl border border-blue-200 dark:border-blue-800 p-6 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0a66c2] text-white flex items-center justify-center">
                  <Key className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">MCP API Key Management</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Generate and manage API keys for AI agent authentication
                  </p>
                </div>
              </div>
              <button
                onClick={() => router.push('/settings?tab=mcp')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors"
              >
                <span>Advanced Settings</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Success/Error Message */}
            {message && (
              <div className={`p-4 rounded-lg ${
                message.type === 'success' 
                  ? 'bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200'
                  : 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
              }`}>
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  <p className="text-sm font-medium">{message.text}</p>
                </div>
              </div>
            )}

            {/* Generated Key Display */}
            {generatedKey && (
              <div className="p-4 bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 rounded-lg">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <h4 className="text-sm font-bold text-green-900 dark:text-green-200 mb-2">
                      API Key Created Successfully!
                    </h4>
                    <p className="text-xs text-green-800 dark:text-green-300 mb-3">
                      Copy this key now - you won't see it again for security reasons.
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 rounded-lg text-xs font-mono text-slate-900 dark:text-white border border-green-200 dark:border-green-800 select-all">
                        {generatedKey}
                      </code>
                      <button
                        onClick={() => handleCopy('generated', generatedKey)}
                        className="px-3 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5"
                      >
                        {copied === 'generated' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span>{copied === 'generated' ? 'Copied!' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Create New Key */}
            <div className="p-4 bg-white dark:bg-[#161f30] rounded-lg border border-slate-200 dark:border-slate-700">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Create New API Key
              </h4>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="e.g., My Kiro Key"
                  className="flex-1 px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0a66c2]"
                  disabled={creatingKey}
                />
                <button
                  onClick={createMcpApiKey}
                  disabled={creatingKey || !newKeyName.trim()}
                  className="px-4 py-2 rounded-lg bg-[#0a66c2] hover:bg-[#004182] disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white text-sm font-bold transition-colors flex items-center gap-2 disabled:cursor-not-allowed"
                >
                  {creatingKey ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Creating...</span>
                    </>
                  ) : (
                    <>
                      <Plus size={16} />
                      <span>Generate</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Keys never expire by default. You can revoke them anytime.
              </p>
            </div>

            {/* API Keys List */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Your API Keys ({mcpApiKeys.filter(k => k.isActive).length} active, {mcpApiKeys.filter(k => !k.isActive).length} revoked)
              </h4>
              
              {loadingKeys ? (
                <div className="py-8 text-center">
                  <div className="w-8 h-8 border-4 border-[#0a66c2] border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Loading API keys...</p>
                </div>
              ) : mcpApiKeys.length === 0 ? (
                <div className="py-8 text-center">
                  <Key className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">No API Keys Yet</p>
                  <p className="text-xs text-slate-500 dark:text-slate-500">Create your first key above to get started</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {mcpApiKeys.map((key) => (
                    <div
                      key={key.id}
                      className={`flex items-center justify-between p-3 rounded-lg border ${
                        key.isActive
                          ? 'bg-white dark:bg-[#161f30] border-slate-200 dark:border-slate-700'
                          : 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800'
                      }`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {key.keyName}
                          </p>
                          {!key.isActive && (
                            <span className="px-2 py-0.5 bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-bold rounded">
                              Revoked
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Key: {key.keyPrefix}... • Created {new Date(key.createdAt).toLocaleDateString()}
                          {key.lastUsedAt && ` • Last used ${new Date(key.lastUsedAt).toLocaleDateString()}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {key.isActive ? (
                          <button
                            onClick={() => revokeMcpApiKey(key.id)}
                            className="px-3 py-1.5 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 hover:bg-yellow-100 dark:hover:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 text-xs font-semibold transition-colors flex items-center gap-1.5"
                            title="Revoke this key (can be deleted later)"
                          >
                            <AlertCircle size={14} />
                            <span>Revoke</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => deleteMcpApiKey(key.id)}
                            className="px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-700 dark:text-red-300 text-xs font-semibold transition-colors flex items-center gap-1.5"
                            title="Permanently delete this revoked key"
                          >
                            <Trash2 size={14} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Help Text */}
            <div className="p-4 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg">
              <p className="text-xs text-blue-800 dark:text-blue-200">
                <strong>💡 Tip:</strong> Use the X-API-Key header with your generated key in the configuration examples below. 
                For more advanced options like expiration dates, visit{' '}
                <button 
                  onClick={() => router.push('/settings?tab=mcp')}
                  className="underline hover:text-blue-600 dark:hover:text-blue-300 font-semibold"
                >
                  Settings → MCP API Keys
                </button>
              </p>
            </div>
          </div>

          {/* Setup Configuration */}
          <div className="bg-white dark:bg-[#161f30] rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">1-Click Client Setup</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Copy and paste the configuration into your AI client configuration file.
                </p>
              </div>

              {/* Tabs */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                <button
                  onClick={() => setActiveTab('claude')}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                    activeTab === 'claude'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Claude Desktop
                </button>
                <button
                  onClick={() => setActiveTab('cursor')}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                    activeTab === 'cursor'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Cursor
                </button>
                <button
                  onClick={() => setActiveTab('antigravity')}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                    activeTab === 'antigravity'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Antigravity IDE
                </button>
                <button
                  onClick={() => setActiveTab('windsurf')}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                    activeTab === 'windsurf'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Windsurf
                </button>
              </div>
            </div>

            {/* Code Snippet Box */}
            <div className="relative">
              <div className="flex items-center justify-between px-4 py-2 bg-slate-900 text-slate-300 text-xs rounded-t-xl font-mono">
                <span>
                  {activeTab === 'claude' && 'claude_desktop_config.json'}
                  {activeTab === 'cursor' && '.cursor/mcp.json'}
                  {activeTab === 'antigravity' && 'mcp_config.json'}
                  {activeTab === 'windsurf' && 'mcp_config.json'}
                </span>
                <button
                  onClick={() => {
                    const text = activeTab === 'claude' ? claudeConfig : activeTab === 'cursor' ? cursorConfig : activeTab === 'antigravity' ? antigravityConfig : windsurfConfig;
                    handleCopy('code', text);
                  }}
                  className="flex items-center gap-1 text-slate-300 hover:text-white text-xs font-bold transition-colors"
                >
                  {copied === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied === 'code' ? 'Copied!' : 'Copy Config'}</span>
                </button>
              </div>
              <pre className="p-4 bg-slate-950 text-slate-100 rounded-b-xl font-mono text-xs overflow-x-auto leading-relaxed border border-t-0 border-slate-800">
                {activeTab === 'claude' && claudeConfig}
                {activeTab === 'cursor' && cursorConfig}
                {activeTab === 'antigravity' && antigravityConfig}
                {activeTab === 'windsurf' && windsurfConfig}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
