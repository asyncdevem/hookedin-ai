'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Copy, Check, Plus, Trash2, KeyRound } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { Notice, Tabs, buttonClass, inputClass, cx } from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';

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

interface OAuthGrant {
  id: string;
  clientName: string;
  scopes: string[];
  createdAt: string;
  expiresAt: string;
}

type Client = 'claude' | 'cursor' | 'windsurf' | 'antigravity';

const CLIENT_FILES: Record<Client, { label: string; file: string }> = {
  claude: { label: 'Claude Desktop', file: 'claude_desktop_config.json' },
  cursor: { label: 'Cursor', file: '.cursor/mcp.json' },
  windsurf: { label: 'Windsurf', file: 'mcp_config.json' },
  antigravity: { label: 'Antigravity', file: 'mcp_config.json' },
};

const KEY_PLACEHOLDER = 'PASTE_YOUR_API_KEY_HERE';

const TOOL_GROUPS: Array<{ group: string; tools: Array<[string, string]> }> = [
  {
    group: 'Writing',
    tools: [
      ['generate_linkedin_post', 'Write a post from a topic'],
      ['generate_from_idea', 'Turn a saved idea into a post'],
      ['generate_post_variations', 'Write alternative versions of a post'],
      ['refine_post', 'Improve an existing draft'],
      ['format_linkedin_post', 'Apply bold, italics and spacing'],
    ],
  },
  {
    group: 'Drafts and publishing',
    tools: [
      ['list_user_drafts', 'List your drafts'],
      ['create_draft_post', 'Save a new draft'],
      ['update_draft', 'Edit a draft'],
      ['publish_to_linkedin', 'Publish to LinkedIn'],
    ],
  },
  {
    group: 'Scheduling',
    tools: [
      ['get_content_calendar', 'Read your calendar'],
      ['create_content_plan', 'Plan posts for a number of days'],
      ['schedule_post', 'Schedule a post'],
      ['update_scheduled_post', 'Edit or move a scheduled post'],
    ],
  },
  {
    group: 'Knowledge and insights',
    tools: [
      ['get_user_context', 'Read your profile, voice and topics'],
      ['add_content_idea', 'Save an idea'],
      ['search_user_knowledge', 'Search past posts and ideas'],
      ['get_post_analytics', 'Engagement for one post'],
      ['get_best_posts', 'Your top posts'],
      ['get_content_insights', 'Patterns across your posts'],
      ['list_linkedin_accounts', 'Connected LinkedIn accounts'],
    ],
  },
];

export default function MCPPage() {
  const { toast, confirm } = useFeedback();
  const [client, setClient] = useState<Client>('claude');
  const [copied, setCopied] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  const [keys, setKeys] = useState<McpApiKey[]>([]);
  const [oauthGrants, setOAuthGrants] = useState<OAuthGrant[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [loadingOAuthGrants, setLoadingOAuthGrants] = useState(true);
  const [newKeyName, setNewKeyName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  const authHeader = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

  const fetchKeys = useCallback(async () => {
    setLoadingKeys(true);
    try {
      const res = await fetch('/api/user/mcp-api-keys', { headers: authHeader() });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setKeys(data.apiKeys || []);
    } catch {
      setError('Could not load your API keys.');
    } finally {
      setLoadingKeys(false);
    }
  }, []);

  const fetchOAuthGrants = useCallback(async () => {
    setLoadingOAuthGrants(true);
    try {
      const res = await fetch('/api/user/mcp-oauth-grants', { headers: authHeader() });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setOAuthGrants(data.grants || []);
    } catch {
      setError('Could not load connected OAuth apps.');
    } finally {
      setLoadingOAuthGrants(false);
    }
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    fetchKeys();
    fetchOAuthGrants();
  }, [fetchKeys, fetchOAuthGrants]);

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast('Could not copy to clipboard', 'error');
    }
  };

  const createKey = async () => {
    if (!newKeyName.trim()) return;
    setCreatingKey(true);
    setError('');
    try {
      const res = await fetch('/api/user/mcp-api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader() },
        body: JSON.stringify({ name: newKeyName.trim(), expiresInDays: null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not create the key');
      setGeneratedKey(data.apiKey.key);
      setNewKeyName('');
      fetchKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the key');
    } finally {
      setCreatingKey(false);
    }
  };

  const removeKey = async (key: McpApiKey) => {
    const permanent = !key.isActive;
    const ok = await confirm({
      title: permanent ? `Delete "${key.keyName}"?` : `Revoke "${key.keyName}"?`,
      description: permanent
        ? 'The revoked key is removed from this list.'
        : 'Any AI tool using this key stops working immediately.',
      confirmLabel: permanent ? 'Delete key' : 'Revoke key',
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/user/mcp-api-keys?keyId=${encodeURIComponent(key.id)}&permanent=${permanent}`, {
        method: 'DELETE',
        headers: authHeader(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not update the key');
      toast(permanent ? 'Key deleted' : 'Key revoked');
      fetchKeys();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update the key', 'error');
    }
  };

  const revokeOAuthGrant = async (grant: OAuthGrant) => {
    const ok = await confirm({
      title: `Disconnect ${grant.clientName}?`,
      description: 'This app will immediately lose access to your HookedIn MCP account.',
      confirmLabel: 'Disconnect app',
    });
    if (!ok) return;
    try {
      const res = await fetch('/api/user/mcp-oauth-grants', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', ...authHeader() },
        body: JSON.stringify({ id: grant.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not disconnect the app.');
      toast('App disconnected');
      fetchOAuthGrants();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not disconnect the app.', 'error');
    }
  };

  const endpoint = `${origin}/api/mcp`;
  // mcp-remote bridges stdio clients to this HTTP server. The key goes in an
  // env var because some clients do not escape spaces inside args on Windows.
  const config = JSON.stringify(
    {
      mcpServers: {
        hookedin: {
          command: 'npx',
          args: ['-y', 'mcp-remote', endpoint, '--header', 'X-API-Key:${HOOKEDIN_API_KEY}'],
          env: { HOOKEDIN_API_KEY: generatedKey ?? KEY_PLACEHOLDER },
        },
      },
    },
    null,
    2
  );

  const activeKeys = keys.filter((k) => k.isActive);

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">MCP server</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Use HookedIn from Claude Desktop, Cursor, Windsurf or any client that supports the Model Context Protocol.
            </p>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              OAuth-capable remote clients can connect to <code className="font-mono">{origin}/api/mcp</code> with browser sign-in and scoped consent. API keys below remain available for scripts and existing integrations.
            </p>
          </div>

          {error && (
            <Notice tone="error" onDismiss={() => setError('')}>
              {error}
            </Notice>
          )}

          {/* Step 1 */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30]">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">1. Create an API key</h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Use one key per tool so you can revoke them separately.</p>
            </div>
            <div className="p-5 space-y-4">
              {generatedKey && (
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-4">
                  <p className="text-sm font-medium text-emerald-900 dark:text-emerald-200">Copy this key now. You will not see it again.</p>
                  <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">It has also been added to the configuration in step 2.</p>
                  <div className="mt-3 flex flex-col sm:flex-row gap-2">
                    <code className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900 font-mono text-xs text-slate-900 dark:text-white break-all select-all">
                      {generatedKey}
                    </code>
                    <button onClick={() => copy('generated', generatedKey)} className={buttonClass('success')}>
                      {copied === 'generated' ? <Check className="w-4 h-4" aria-hidden /> : <Copy className="w-4 h-4" aria-hidden />}
                      {copied === 'generated' ? 'Copied' : 'Copy key'}
                    </button>
                  </div>
                </div>
              )}

              <form
                className="flex flex-col sm:flex-row gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  createKey();
                }}
              >
                <label htmlFor="mcp-key-name" className="sr-only">
                  Key name
                </label>
                <input
                  id="mcp-key-name"
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="Name it after the tool, e.g. Claude on my laptop"
                  className={inputClass}
                  disabled={creatingKey}
                />
                <button type="submit" disabled={creatingKey || !newKeyName.trim()} className={buttonClass('primary')}>
                  <Plus className="w-4 h-4" aria-hidden />
                  {creatingKey ? 'Creating…' : 'Create key'}
                </button>
              </form>

              {loadingKeys ? (
                <div className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" aria-hidden />
              ) : keys.length > 0 ? (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                  {keys.map((key) => (
                    <li key={key.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0 flex items-start gap-3">
                        <KeyRound className={cx('w-4 h-4 mt-0.5 shrink-0', key.isActive ? 'text-slate-500' : 'text-slate-300')} aria-hidden />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={cx('text-sm font-medium truncate', key.isActive ? 'text-slate-900 dark:text-white' : 'text-slate-400 line-through')}>
                              {key.keyName}
                            </span>
                            {!key.isActive && <span className="text-xs text-slate-500">Revoked</span>}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono">{key.keyPrefix}…</span> · created {new Date(key.createdAt).toLocaleDateString()}
                            {key.lastUsedAt ? ` · last used ${new Date(key.lastUsedAt).toLocaleDateString()}` : ' · never used'}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => removeKey(key)}
                        className={cx(buttonClass('ghost', 'sm'), 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30')}
                      >
                        {key.isActive ? 'Revoke' : <Trash2 className="w-4 h-4" aria-label="Delete key" />}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Need a key that expires? Create it in{' '}
                <Link href="/settings" className="text-[#0a66c2] hover:underline">
                  Settings → MCP
                </Link>
                .
              </p>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30]">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Connected OAuth apps</h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Review and immediately revoke remote MCP app access.
              </p>
            </div>
            <div className="p-5">
              {loadingOAuthGrants ? (
                <div className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" aria-hidden />
              ) : oauthGrants.length ? (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                  {oauthGrants.map((grant) => (
                    <li key={grant.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{grant.clientName}</p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Scopes: {grant.scopes.join(', ')} · Expires {new Date(grant.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        onClick={() => revokeOAuthGrant(grant)}
                        className={cx(buttonClass('ghost', 'sm'), 'shrink-0 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30')}
                      >
                        Disconnect
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">No connected OAuth apps.</p>
              )}
            </div>
          </section>

          {/* Step 2 */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">2. Add HookedIn to your client</h2>
                <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                  Paste this into <code className="font-mono text-xs">{CLIENT_FILES[client].file}</code>, then restart the client.
                </p>
              </div>
              <Tabs
                label="MCP client"
                value={client}
                onChange={setClient}
                options={(Object.keys(CLIENT_FILES) as Client[]).map((c) => ({ value: c, label: CLIENT_FILES[c].label }))}
              />
            </div>
            <div className="p-5 space-y-3">
              {!generatedKey && (
                <Notice tone="info">
                  {activeKeys.length
                    ? `Replace ${KEY_PLACEHOLDER} with your key. Only the start of saved keys is shown, so create a new key if you no longer have it.`
                    : 'Create a key in step 1 and it will be filled in here.'}
                </Notice>
              )}
              <div className="rounded-lg overflow-hidden border border-slate-800">
                <div className="flex items-center justify-between px-4 py-2 bg-slate-900 text-xs text-slate-300 font-mono">
                  <span>{CLIENT_FILES[client].file}</span>
                  <button onClick={() => copy('config', config)} className="inline-flex items-center gap-1 font-sans font-medium hover:text-white">
                    {copied === 'config' ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden /> : <Copy className="w-3.5 h-3.5" aria-hidden />}
                    {copied === 'config' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="p-4 bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">{config}</pre>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm">
                <span className="text-slate-500 dark:text-slate-400">Server URL</span>
                <code className="font-mono text-xs text-slate-900 dark:text-white break-all">{endpoint}</code>
                <button onClick={() => copy('endpoint', endpoint)} className={cx(buttonClass('ghost', 'sm'), 'sm:ml-auto')}>
                  {copied === 'endpoint' ? 'Copied' : 'Copy URL'}
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Requires Node.js. The config uses <code className="font-mono">mcp-remote</code> to connect clients that only support local servers.
              </p>
            </div>
          </section>

          {/* Reference */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30]">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">What your AI tool can do</h2>
            </div>
            <div className="p-5 grid sm:grid-cols-2 gap-x-8 gap-y-6">
              {TOOL_GROUPS.map((g) => (
                <div key={g.group}>
                  <h3 className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{g.group}</h3>
                  <dl className="mt-2 space-y-1.5">
                    {g.tools.map(([name, desc]) => (
                      <div key={name} className="text-sm">
                        <dt className="inline font-mono text-xs text-slate-900 dark:text-white">{name}</dt>
                        <dd className="inline text-slate-500 dark:text-slate-400"> — {desc}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
}
