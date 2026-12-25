import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import {
  createConsentTicket,
  getPublicAppOrigin,
  hashSecret,
  isRegisteredRedirectUri,
  MCP_SCOPE_INFO,
  resolveRedirectUri,
  MCP_SCOPES,
  REQUIRED_MCP_SCOPE,
  verifyConsentTicket,
} from '@/lib/mcp-oauth';
import { parseUniqueFormBody, readLimitedBody, RequestBodyTooLargeError } from '@/lib/request-body';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]!);
}

// Browsers enforce the CSP form-action directive on redirects that follow a
// form submission, so a 303 from this POST to the client's redirect_uri
// (loopback, claude.ai, custom scheme) is blocked. Return a page that
// navigates there instead; navigation is not governed by form-action.
function callbackNavigation(redirect: URL): NextResponse {
  const target = escapeHtml(redirect.toString());
  const html = `<!doctype html><html><head><meta charset="utf-8">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="refresh" content="0;url=${target}">
  <title>Returning to application</title></head>
  <body style="font-family:system-ui;max-width:520px;margin:80px auto;padding:24px">
  <p>Returning to the application&hellip;</p>
  <p>If nothing happens, <a href="${target}">continue</a>.</p></body></html>`;
  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

// Lucide icon paths (lucide.dev), inlined because the page allows no scripts or external assets.
const SCOPE_ICONS: Record<(typeof MCP_SCOPES)[number], string> = {
  'posts:read': '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  'posts:write': '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
  'linkedin:publish': '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  'schedule:write': '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  'admin:blog': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
};
const SHIELD_ICON = '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>';

function icon(paths: string, size = 20): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

function describeRedirect(redirectUri: string): string {
  try {
    const url = new URL(redirectUri);
    if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return 'an application on this computer';
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.host;
    return `${url.protocol}// (desktop application)`;
  } catch {
    return redirectUri;
  }
}

const CONSENT_STYLES = `
*{box-sizing:border-box}
:root{color-scheme:light dark;--bg:#ffffff;--card:#ffffff;--border:#e2e8f0;--text:#0f172a;--muted:#475569;--subtle:#f8fafc;--brand:#0a66c2;--brand-hover:#004182;--track:#cbd5e1;--warn-bg:#fffbeb;--warn-text:#92400e;--warn-border:#fde68a}
@media (prefers-color-scheme:dark){:root{--bg:#0b0f17;--card:#161f30;--border:#26324a;--text:#f1f5f9;--muted:#a3b1c6;--subtle:#111827;--track:#475569;--warn-bg:#2a2112;--warn-text:#fcd34d;--warn-border:#5c4716}}
body{margin:0;min-height:100vh;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;align-items:flex-start;justify-content:center;padding:48px 16px}
.wrap{width:100%;max-width:480px}
.brand{display:flex;align-items:center;gap:10px;justify-content:center;margin-bottom:24px;font-weight:700;font-size:18px}
.brand img{width:36px;height:36px;border-radius:8px;object-fit:cover}
.card{background:var(--card);border:1px solid var(--border);border-radius:16px;box-shadow:0 1px 3px rgba(15,23,42,.06),0 8px 24px rgba(15,23,42,.06);overflow:hidden}
.head{padding:24px 24px 20px;border-bottom:1px solid var(--border)}
.head h1{margin:0 0 6px;font-size:20px;line-height:1.3}
.head p{margin:0;color:var(--muted);font-size:14px}
.meta{display:flex;flex-direction:column;gap:6px;margin-top:16px;padding:12px 14px;background:var(--subtle);border:1px solid var(--border);border-radius:10px;font-size:13px;color:var(--muted)}
.meta strong{color:var(--text);font-weight:600;word-break:break-all}
.section{padding:20px 24px 8px}
.section h2{margin:0 0 4px;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
.section .hint{margin:0 0 12px;font-size:13px;color:var(--muted)}
.scope{display:flex;gap:14px;align-items:flex-start;padding:14px 0;border-top:1px solid var(--border);cursor:pointer}
.scope:first-of-type{border-top:0}
.scope .ico{flex:none;width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(10,102,194,.1);color:var(--brand)}
.scope .txt{flex:1;min-width:0}
.scope .title{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-weight:600;font-size:15px}
.scope .desc{margin-top:2px;font-size:13px;color:var(--muted)}
.pill{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:600;border:1px solid var(--border);color:var(--muted);background:var(--subtle)}
.pill.admin{color:var(--warn-text);background:var(--warn-bg);border-color:var(--warn-border)}
.switch{flex:none;appearance:none;-webkit-appearance:none;margin:6px 0 0;width:40px;height:24px;border-radius:999px;background:var(--track);position:relative;cursor:pointer;transition:background .15s}
.switch::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
.switch:checked{background:var(--brand)}
.switch:checked::after{transform:translateX(16px)}
.switch:disabled{cursor:not-allowed;opacity:.6}
.switch:focus-visible,.btn:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
.required{cursor:default}
.note{margin:8px 24px 0;padding:12px 14px;border-radius:10px;font-size:13px;color:var(--muted);background:var(--subtle);border:1px solid var(--border);display:flex;gap:10px}
.note svg{flex:none;color:var(--brand);margin-top:1px}
.actions{display:flex;gap:12px;padding:20px 24px 24px}
.btn{flex:1;height:44px;border-radius:10px;font:600 15px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer;border:1px solid var(--border);background:var(--card);color:var(--text);transition:background .15s,border-color .15s}
.btn:hover{background:var(--subtle)}
.btn.primary{background:var(--brand);border-color:var(--brand);color:#fff}
.btn.primary:hover{background:var(--brand-hover);border-color:var(--brand-hover)}
.foot{margin-top:16px;text-align:center;font-size:12px;color:var(--muted)}
`;

function renderConsentPage(options: {
  clientName: string;
  redirectUri: string;
  userEmail: string;
  scopes: (typeof MCP_SCOPES)[number][];
  consentTicket: string;
  formAction: string;
}): string {
  const clientName = escapeHtml(options.clientName);
  const scopeRows = options.scopes.map((scope) => {
    const info = MCP_SCOPE_INFO[scope];
    const required = scope === REQUIRED_MCP_SCOPE;
    const id = `grant-${scope.replace(':', '-')}`;
    const badge = required
      ? '<span class="pill">Required</span>'
      : scope === 'admin:blog'
        ? '<span class="pill admin">Admin</span>'
        : '';
    // Disabled inputs are not submitted, so the required scope is always granted server-side.
    const input = required
      ? `<input class="switch" type="checkbox" id="${id}" checked disabled aria-describedby="${id}-desc">`
      : `<input class="switch" type="checkbox" id="${id}" name="grant_${scope}" value="on" checked aria-describedby="${id}-desc">`;
    return `<label class="scope${required ? ' required' : ''}" for="${id}">
      <span class="ico">${icon(SCOPE_ICONS[scope])}</span>
      <span class="txt"><span class="title">${escapeHtml(info.title)}${badge}</span>
      <span class="desc" id="${id}-desc">${escapeHtml(info.description)}</span></span>
      ${input}</label>`;
  }).join('');

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Authorize ${clientName} | HookedIn</title><style>${CONSENT_STYLES}</style></head>
<body><main class="wrap">
<div class="brand"><img src="/assets/logo.png" alt="" width="36" height="36"><span>HookedIn</span></div>
<form class="card" method="post" action="${escapeHtml(options.formAction)}">
  <div class="head">
    <h1>${clientName} wants to access your HookedIn account</h1>
    <p>Choose what this application can do. You can revoke access at any time in Settings.</p>
    <div class="meta">
      <span>Signed in as <strong>${escapeHtml(options.userEmail)}</strong></span>
      <span>Returns to <strong>${escapeHtml(describeRedirect(options.redirectUri))}</strong></span>
    </div>
  </div>
  <div class="section">
    <h2>Permissions</h2>
    <p class="hint">Turn off anything you don't want to share. Tools that need a disabled permission won't work.</p>
    ${scopeRows}
  </div>
  <div class="note">${icon(SHIELD_ICON, 18)}<span>HookedIn never shares your password or LinkedIn credentials with ${clientName}.</span></div>
  <input type="hidden" name="consent_ticket" value="${escapeHtml(options.consentTicket)}">
  <div class="actions">
    <button class="btn" type="submit" name="decision" value="deny">Deny</button>
    <button class="btn primary" type="submit" name="decision" value="allow">Allow access</button>
  </div>
</form>
<p class="foot">Only authorize applications you trust.</p>
</main></body></html>`;
}

export async function GET(req: NextRequest) {
  const rateLimit = await checkRateLimit(req, 'oauth');
  if (!rateLimit.allowed && rateLimit.retryAfter) return createRateLimitResponse(rateLimit.retryAfter);

  const search = req.nextUrl.searchParams;
  const clientId = search.get('client_id');
  const rawRedirectUri = search.get('redirect_uri');
  const codeChallenge = search.get('code_challenge');
  const challengeMethod = search.get('code_challenge_method');
  const responseType = search.get('response_type');
  const state = search.get('state');
  const parsedScopes = (search.get('scope') || REQUIRED_MCP_SCOPE).split(/\s+/).filter(Boolean);
  // Read access is always part of the grant, even if the client did not ask for it.
  const requestedScopes = parsedScopes.includes(REQUIRED_MCP_SCOPE)
    ? parsedScopes
    : [REQUIRED_MCP_SCOPE, ...parsedScopes];

  if (
    responseType !== 'code' ||
    challengeMethod !== 'S256' ||
    !codeChallenge ||
    !/^[A-Za-z0-9_-]{43}$/.test(codeChallenge) ||
    !clientId ||
    !rawRedirectUri ||
    !state ||
    // Clients such as Gemini send opaque state values over 1,000 characters.
    state.length > 4096
  ) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  const client = await prisma.mcp_oauth_clients.findUnique({ where: { client_id: clientId } });
  const redirectUri = client ? resolveRedirectUri(client.redirect_uris, rawRedirectUri) : null;
  if (
    !client ||
    !client.grant_types.includes('authorization_code') ||
    !client.response_types.includes('code') ||
    !redirectUri
  ) {
    return NextResponse.json({ error: 'invalid_client' }, { status: 400 });
  }
  if (
    new Set(requestedScopes).size !== requestedScopes.length ||
    requestedScopes.some((scope) =>
      !(MCP_SCOPES as readonly string[]).includes(scope) || !client.scopes.includes(scope)
    )
  ) {
    return NextResponse.json({ error: 'invalid_scope' }, { status: 400 });
  }

  const token = req.cookies.get('auth-token')?.value || req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const payload = token ? verifyToken(token) : null;
  if (!payload?.userId) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('returnTo', req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  const user = await prisma.users.findUnique({ where: { id: payload.userId }, select: { id: true, email: true, role: true, is_active: true } });
  if (!user?.is_active) return NextResponse.json({ error: 'access_denied' }, { status: 403 });
  if (requestedScopes.includes('admin:blog') && user.role !== 'admin') {
    return NextResponse.json({ error: 'access_denied', error_description: 'Admin role required' }, { status: 403 });
  }

  const appOrigin = getPublicAppOrigin(req);
  const consentTicket = createConsentTicket({
    userId: user.id,
    clientId,
    redirectUri,
    codeChallenge,
    scopes: requestedScopes,
    state,
  });
  await prisma.mcp_oauth_codes.create({
    data: {
      id: crypto.randomUUID(),
      code_hash: hashSecret(consentTicket),
      code_type: 'consent_ticket',
      client_id: clientId,
      user_id: user.id,
      redirect_uri: redirectUri,
      scopes: requestedScopes,
      code_challenge: codeChallenge,
      expires_at: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
  const orderedScopes = MCP_SCOPES.filter((scope) => requestedScopes.includes(scope));
  const html = renderConsentPage({
    clientName: client.client_name,
    redirectUri,
    userEmail: user.email,
    scopes: orderedScopes,
    consentTicket,
    formAction: new URL('/api/oauth/authorize', appOrigin).toString(),
  });
  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self' ${appOrigin}; base-uri 'none'; frame-ancestors 'none'`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function POST(req: NextRequest) {
  const rateLimit = await checkRateLimit(req, 'oauth');
  if (!rateLimit.allowed && rateLimit.retryAfter) return createRateLimitResponse(rateLimit.retryAfter);

  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
    return NextResponse.json({ error: 'invalid_request' }, { status: 415 });
  }
  let form: Record<string, string>;
  try {
    form = parseUniqueFormBody(await readLimitedBody(req, 16 * 1024));
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) return NextResponse.json({ error: 'invalid_request' }, { status: 413 });
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const decision = form.decision;
  const ticket = verifyConsentTicket(form.consent_ticket || '');
  if (!ticket || !['allow', 'deny'].includes(String(decision))) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  const token = req.cookies.get('auth-token')?.value || req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const payload = token ? verifyToken(token) : null;
  if (!payload?.userId || payload.userId !== ticket.userId) {
    return NextResponse.json({ error: 'login_required' }, { status: 401 });
  }

  const [client, user] = await Promise.all([
    prisma.mcp_oauth_clients.findUnique({ where: { client_id: ticket.clientId } }),
    prisma.users.findUnique({ where: { id: payload.userId }, select: { id: true, role: true, is_active: true } }),
  ]);
  if (
    !client ||
    !isRegisteredRedirectUri(client.redirect_uris, ticket.redirectUri) ||
    !client.grant_types.includes('authorization_code') ||
    ticket.scopes.some((scope) => !client.scopes.includes(scope)) ||
    !user?.is_active ||
    (ticket.scopes.includes('admin:blog') && user.role !== 'admin')
  ) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const pendingConsent = await prisma.mcp_oauth_codes.findUnique({
    where: { code_hash: hashSecret(String(form.consent_ticket)) },
  });
  if (
    !pendingConsent ||
    pendingConsent.code_type !== 'consent_ticket' ||
    pendingConsent.expires_at < new Date() ||
    pendingConsent.client_id !== ticket.clientId ||
    pendingConsent.user_id !== ticket.userId ||
    pendingConsent.redirect_uri !== ticket.redirectUri ||
    pendingConsent.code_challenge !== ticket.codeChallenge ||
    pendingConsent.scopes.length !== ticket.scopes.length ||
    pendingConsent.scopes.some((scope) => !ticket.scopes.includes(scope))
  ) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const consumed = await prisma.mcp_oauth_codes.deleteMany({
    where: { id: pendingConsent.id, expires_at: { gt: new Date() } },
  });
  if (consumed.count !== 1) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  const redirect = new URL(ticket.redirectUri);
  if (decision !== 'allow') {
    redirect.searchParams.set('error', 'access_denied');
    redirect.searchParams.set('state', ticket.state);
    return callbackNavigation(redirect);
  }

  // The user can narrow the requested scopes but never widen them; read access is always granted.
  const grantedScopes = ticket.scopes.filter(
    (scope) => scope === REQUIRED_MCP_SCOPE || form[`grant_${scope}`] === 'on'
  );
  if (!grantedScopes.includes(REQUIRED_MCP_SCOPE)) grantedScopes.unshift(REQUIRED_MCP_SCOPE);

  const code = crypto.randomBytes(32).toString('base64url');
  await prisma.mcp_oauth_codes.create({
    data: {
      id: crypto.randomUUID(),
      code_hash: hashSecret(code),
      code_type: 'authorization_code',
      client_id: ticket.clientId,
      user_id: payload.userId,
      redirect_uri: ticket.redirectUri,
      scopes: grantedScopes,
      code_challenge: ticket.codeChallenge,
      expires_at: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
  await prisma.activity_logs.create({
    data: { id: crypto.randomUUID(), user_id: payload.userId, action: 'mcp_oauth_consent', metadata: JSON.stringify({ clientId: ticket.clientId, requestedScopes: ticket.scopes, scopes: grantedScopes }), user_agent: 'MCP OAuth' },
  });
  redirect.searchParams.set('code', code);
  redirect.searchParams.set('state', ticket.state);
  return callbackNavigation(redirect);
}
