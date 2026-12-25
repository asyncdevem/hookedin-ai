import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { hashSecret, MCP_SCOPES } from '@/lib/mcp-oauth';

export async function GET(req: NextRequest) {
  const search = req.nextUrl.searchParams;
  const clientId = search.get('client_id');
  const redirectUri = search.get('redirect_uri');
  const codeChallenge = search.get('code_challenge');
  const challengeMethod = search.get('code_challenge_method');
  const responseType = search.get('response_type');
  const state = search.get('state');
  const requestedScopes = (search.get('scope') || 'posts:read').split(/\s+/);

  if (responseType !== 'code' || challengeMethod !== 'S256' || !codeChallenge || !clientId || !redirectUri) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  const client = await prisma.mcp_oauth_clients.findUnique({ where: { client_id: clientId } });
  if (!client || !client.redirect_uris.includes(redirectUri)) {
    return NextResponse.json({ error: 'invalid_client' }, { status: 400 });
  }
  if (requestedScopes.some((scope) => !(MCP_SCOPES as readonly string[]).some((allowed) => allowed === scope))) {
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

  const html = `<!doctype html><html><head><title>Authorize ${client.client_name}</title></head>
  <body style="font-family:system-ui;max-width:520px;margin:80px auto;padding:24px">
  <h1>Authorize ${client.client_name}</h1>
  <p>This application requests access to:</p><ul>${requestedScopes.map((scope) => `<li>${scope}</li>`).join('')}</ul>
  <form method="post" action="/api/oauth/authorize">
  <input type="hidden" name="client_id" value="${clientId}">
  <input type="hidden" name="redirect_uri" value="${redirectUri}">
  <input type="hidden" name="code_challenge" value="${codeChallenge}">
  <input type="hidden" name="scope" value="${requestedScopes.join(' ')}">
  ${state ? `<input type="hidden" name="state" value="${state.replace(/["&<>]/g, '')}">` : ''}
  <button name="decision" value="deny">Deny</button>
  <button name="decision" value="allow">Allow</button></form></body></html>`;
  return new NextResponse(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const decision = form.get('decision');
  const clientId = String(form.get('client_id') || '');
  const redirectUri = String(form.get('redirect_uri') || '');
  const codeChallenge = String(form.get('code_challenge') || '');
  const scopes = String(form.get('scope') || '').split(/\s+/).filter(Boolean);
  const state = form.get('state') ? String(form.get('state')) : '';

  const token = req.cookies.get('auth-token')?.value || req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const payload = token ? verifyToken(token) : null;
  if (!payload?.userId) return NextResponse.json({ error: 'login_required' }, { status: 401 });

  const client = await prisma.mcp_oauth_clients.findUnique({ where: { client_id: clientId } });
  if (!client || !client.redirect_uris.includes(redirectUri)) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const redirect = new URL(redirectUri);
  if (decision !== 'allow') {
    redirect.searchParams.set('error', 'access_denied');
    if (state) redirect.searchParams.set('state', state);
    return NextResponse.redirect(redirect);
  }

  const code = crypto.randomBytes(32).toString('base64url');
  await prisma.mcp_oauth_codes.create({
    data: {
      id: crypto.randomUUID(),
      code_hash: hashSecret(code),
      client_id: clientId,
      user_id: payload.userId,
      redirect_uri: redirectUri,
      scopes,
      code_challenge: codeChallenge,
      expires_at: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
  await prisma.activity_logs.create({
    data: { id: crypto.randomUUID(), user_id: payload.userId, action: 'mcp_oauth_consent', metadata: JSON.stringify({ clientId, scopes }), user_agent: 'MCP OAuth' },
  });
  redirect.searchParams.set('code', code);
  if (state) redirect.searchParams.set('state', state);
  return NextResponse.redirect(redirect);
}
