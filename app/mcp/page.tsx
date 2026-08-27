'use client';

import { useState, useEffect } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Image from 'next/image';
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
  ShieldCheck
} from 'lucide-react';

export default function MCPPage() {
  const [activeTab, setActiveTab] = useState<'claude' | 'cursor' | 'antigravity' | 'windsurf'>('claude');
  const [copied, setCopied] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState<string>('YOUR_HOOKEDIN_API_KEY');
  const [origin, setOrigin] = useState<string>('http://localhost:3000');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
      const userStr = localStorage.getItem('user');
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          if (user.apiKey) setApiKey(user.apiKey);
        } catch {}
      }
    }
  }, []);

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
          `Authorization: Bearer ${apiKey}`
        ]
      }
    }
  }, null, 2);

  const cursorConfig = JSON.stringify({
    mcpServers: {
      hookedin: {
        url: `${origin}/api/mcp`,
        headers: {
          Authorization: `Bearer ${apiKey}`
        }
      }
    }
  }, null, 2);

  const antigravityConfig = JSON.stringify({
    mcpServers: {
      hookedin: {
        serverUrl: `${origin}/api/mcp`,
        authHeader: `Bearer ${apiKey}`
      }
    }
  }, null, 2);

  const windsurfConfig = JSON.stringify({
    mcpServers: {
      hookedin: {
        endpoint: `${origin}/api/mcp`,
        headers: {
          Authorization: `Bearer ${apiKey}`
        }
      }
    }
  }, null, 2);

  const tools = [
    {
      name: 'generate_linkedin_post',
      desc: 'Generate viral hooks, breakdowns, and high-converting stories optimized for LinkedIn algorithm reach.',
      icon: Sparkles,
    },
    {
      name: 'format_linkedin_post',
      desc: 'Apply Unicode bold, italics, spacing, and structured bullets that render cleanly in LinkedIn feed.',
      icon: Type,
    },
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
      name: 'publish_to_linkedin',
      desc: 'Publish posts directly to your connected personal LinkedIn profile in 1 automated step.',
      icon: Share2,
    },
  ];

  return (
    <>
      <Header />
      <main className="min-h-screen bg-white dark:bg-[#0b0f17] pt-24 pb-16 px-4 sm:px-6 lg:px-8">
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
                  These 5 tools are automatically registered in any connected AI environment.
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                5 Tools
              </span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {tools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <div
                    key={tool.name}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] shadow-xs space-y-2"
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
      </main>
      <Footer />
    </>
  );
}
