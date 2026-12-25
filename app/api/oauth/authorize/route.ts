import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { createConsentTicket, getPublicAppOrigin, hashSecret, MCP_SCOPES, verifyConsentTicket } from '@/lib/mcp-oauth';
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

export async function GET(req: NextRequest) {
  const rateLimit = await checkRateLimit(req, 'oauth');
  if (!rateLimit.allowed && rateLimit.retryAfter) return createRateLimitResponse(rateLimit.retryAfter);

  const search = req.nextUrl.searchParams;
  const clientId = search.get('client_id');
  const redirectUri = search.get('redirect_uri');
  const codeChallenge = search.get('code_challenge');
  const challengeMethod = search.get('code_challenge_method');
  const responseType = search.get('response_type');
  const state = search.get('state');
  const requestedScopes = (search.get('scope') || 'posts:read').split(/\s+/);

  if (
    responseType !== 'code' ||
    challengeMethod !== 'S256' ||
    !codeChallenge ||
    !/^[A-Za-z0-9_-]{43}$/.test(codeChallenge) ||
    !clientId ||
    !redirectUri ||
    !state ||
    state.length > 512
  ) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  const client = await prisma.mcp_oauth_clients.findUnique({ where: { client_id: clientId } });
  if (
    !client ||
    !client.grant_types.includes('authorization_code') ||
    !client.response_types.includes('code') ||
    !client.redirect_uris.includes(redirectUri)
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

  const user = await prisma.users.findUnique({ where: { id: payload.userId }, select: { id: true, role: true, is_active: true } });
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
  const html = `<!doctype html><html><head><title>Authorize ${escapeHtml(client.client_name)}</title></head>
  <body style="font-family:system-ui;max-width:520px;margin:80px auto;padding:24px">
  <h1>Authorize ${escapeHtml(client.client_name)}</h1>
  <p>Redirecting back to: <code>${escapeHtml(redirectUri)}</code></p>
  <p>This application requests access to:</p><ul>${requestedScopes.map((scope) => `<li>${scope}</li>`).join('')}</ul>
  <form method="post" action="${escapeHtml(new URL('/api/oauth/authorize', appOrigin).toString())}">
  <input type="hidden" name="consent_ticket" value="${consentTicket}">
  <button name="decision" value="deny">Deny</button>
  <button name="decision" value="allow">Allow</button></form></body></html>`;
  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${appOrigin}; base-uri 'none'; frame-ancestors 'none'`,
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
    !client.redirect_uris.includes(ticket.redirectUri) ||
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

  const code = crypto.randomBytes(32).toString('base64url');
  await prisma.mcp_oauth_codes.create({
    data: {
      id: crypto.randomUUID(),
      code_hash: hashSecret(code),
      code_type: 'authorization_code',
      client_id: ticket.clientId,
      user_id: payload.userId,
      redirect_uri: ticket.redirectUri,
      scopes: ticket.scopes,
      code_challenge: ticket.codeChallenge,
      expires_at: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
  await prisma.activity_logs.create({
    data: { id: crypto.randomUUID(), user_id: payload.userId, action: 'mcp_oauth_consent', metadata: JSON.stringify({ clientId: ticket.clientId, scopes: ticket.scopes }), user_agent: 'MCP OAuth' },
  });
  redirect.searchParams.set('code', code);
  redirect.searchParams.set('state', ticket.state);
  return callbackNavigation(redirect);
}
