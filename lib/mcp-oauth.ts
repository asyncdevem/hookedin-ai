import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';

export const MCP_SCOPES = ['posts:read', 'posts:write', 'linkedin:publish', 'schedule:write', 'admin:blog'] as const;

// Every grant includes read access; without it no tool works.
export const REQUIRED_MCP_SCOPE = 'posts:read' satisfies (typeof MCP_SCOPES)[number];

export const MCP_SCOPE_INFO: Record<(typeof MCP_SCOPES)[number], { title: string; description: string }> = {
  'posts:read': {
    title: 'View your content',
    description: 'Read your drafts, post analytics, content calendar, profile context and connected LinkedIn accounts.',
  },
  'posts:write': {
    title: 'Create and edit drafts',
    description: 'Generate, format and refine posts, save drafts and add content ideas. AI generation uses your credits.',
  },
  'linkedin:publish': {
    title: 'Publish to LinkedIn',
    description: 'Post content to your LinkedIn profile or organization pages on your behalf.',
  },
  'schedule:write': {
    title: 'Schedule posts',
    description: 'Create content plans and schedule or reschedule posts for automatic publishing.',
  },
  'admin:blog': {
    title: 'Manage the HookedIn blog',
    description: 'Admin only. Create, edit, publish and delete posts on the public HookedIn blog.',
  },
};

export function getPublicAppOrigin(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('NEXT_PUBLIC_APP_URL must be configured for production OAuth.');
    }
    return request.nextUrl.origin;
  }

  const url = new URL(configured);
  if (
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    (process.env.NODE_ENV === 'production' && url.protocol !== 'https:')
  ) {
    throw new Error('NEXT_PUBLIC_APP_URL must be a canonical HTTPS origin in production.');
  }
  return url.origin;
}

const TOOL_SCOPES: Record<string, (typeof MCP_SCOPES)[number]> = {
  generate_linkedin_post: 'posts:write',
  format_linkedin_post: 'posts:write',
  list_user_drafts: 'posts:read',
  create_draft_post: 'posts:write',
  publish_to_linkedin: 'linkedin:publish',
  get_user_context: 'posts:read',
  add_content_idea: 'posts:write',
  search_user_knowledge: 'posts:read',
  get_post_analytics: 'posts:read',
  get_best_posts: 'posts:read',
  get_content_insights: 'posts:read',
  get_content_calendar: 'posts:read',
  create_content_plan: 'schedule:write',
  schedule_post: 'schedule:write',
  update_scheduled_post: 'schedule:write',
  generate_from_idea: 'posts:write',
  generate_post_variations: 'posts:write',
  refine_post: 'posts:write',
  update_draft: 'posts:write',
  list_linkedin_accounts: 'posts:read',
  list_blog_posts: 'admin:blog',
  get_blog_post: 'admin:blog',
  create_blog_post: 'admin:blog',
  update_blog_post: 'admin:blog',
  publish_blog_post: 'admin:blog',
  unpublish_blog_post: 'admin:blog',
  set_blog_cover_image: 'admin:blog',
  delete_blog_post: 'admin:blog',
};

const LOOPBACK_HOSTS = ['127.0.0.1', '[::1]', 'localhost'];

// Exact match, except that loopback HTTP redirects may use any port (RFC 8252 §7.3).
// Native clients such as VS Code register "http://127.0.0.1/" and listen on a random port.
export function isRegisteredRedirectUri(registered: string[], redirectUri: string): boolean {
  if (registered.includes(redirectUri)) return true;
  let requested: URL;
  try {
    requested = new URL(redirectUri);
  } catch {
    return false;
  }
  if (requested.protocol !== 'http:' || !LOOPBACK_HOSTS.includes(requested.hostname)) return false;
  return registered.some((value) => {
    try {
      const allowed = new URL(value);
      return (
        allowed.protocol === 'http:' &&
        allowed.hostname === requested.hostname &&
        allowed.pathname === requested.pathname &&
        allowed.search === requested.search &&
        !allowed.username && !allowed.password && !requested.username && !requested.password
      );
    } catch {
      return false;
    }
  });
}

/**
 * Returns the redirect URI to use for this request, or null if it isn't registered.
 *
 * Next.js normalizes the first `127.x.x.x` or `[::1]` in a request URL to `localhost`
 * (REGEX_LOCALHOST_HOSTNAME in next/dist/server/web/next-url.js), including inside the
 * redirect_uri query value. So `http://127.0.0.1:33418/` arrives as `http://localhost:33418/`.
 * When the client registered no localhost URI but did register a loopback IP URI with the
 * same path, restore that IP so we send the browser where the client is actually listening.
 */
export function resolveRedirectUri(registered: string[], redirectUri: string): string | null {
  if (isRegisteredRedirectUri(registered, redirectUri)) return redirectUri;
  let requested: URL;
  try {
    requested = new URL(redirectUri);
  } catch {
    return null;
  }
  if (requested.protocol !== 'http:' || requested.hostname !== 'localhost') return null;
  for (const host of ['127.0.0.1', '[::1]']) {
    const restored = new URL(requested.toString());
    restored.hostname = host;
    const candidate = restored.toString();
    if (isRegisteredRedirectUri(registered, candidate)) return candidate;
  }
  return null;
}

export function hashSecret(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function constantTimeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function verifyPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(codeVerifier) || !/^[A-Za-z0-9_-]{43}$/.test(codeChallenge)) {
    return false;
  }
  const challenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return crypto.timingSafeEqual(Buffer.from(challenge), Buffer.from(codeChallenge));
}

export function getRequiredMCPScope(toolName: string): (typeof MCP_SCOPES)[number] | null {
  return TOOL_SCOPES[toolName] || null;
}

export function createConsentTicket(payload: {
  userId: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string[];
  state: string;
}): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not configured');
  return jwt.sign({ ...payload, ticketId: crypto.randomBytes(16).toString('hex'), purpose: 'mcp_oauth_consent' }, secret, {
    expiresIn: '10m',
    issuer: 'hookedin-mcp',
    audience: 'hookedin-mcp-consent',
  });
}

export function verifyConsentTicket(ticket: string): ( {
  userId: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string[];
  state: string;
} ) | null {
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;
  try {
    const payload = jwt.verify(ticket, secret, {
      issuer: 'hookedin-mcp',
      audience: 'hookedin-mcp-consent',
    }) as jwt.JwtPayload & {
      purpose?: string;
      ticketId?: string;
      userId?: string;
      clientId?: string;
      redirectUri?: string;
      codeChallenge?: string;
      scopes?: string[];
      state?: string;
    };
    if (
      payload.purpose !== 'mcp_oauth_consent' ||
      !payload.ticketId ||
      !payload.userId ||
      !payload.clientId ||
      !payload.redirectUri ||
      !payload.codeChallenge ||
      !Array.isArray(payload.scopes) ||
      !payload.scopes.every((scope) => MCP_SCOPES.includes(scope as (typeof MCP_SCOPES)[number])) ||
      typeof payload.state !== 'string'
    ) return null;
    return {
      userId: payload.userId,
      clientId: payload.clientId,
      redirectUri: payload.redirectUri,
      codeChallenge: payload.codeChallenge,
      scopes: payload.scopes,
      state: payload.state,
    };
  } catch {
    return null;
  }
}

export function generateAccessToken(userId: string, scopes: string[], clientId: string): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not configured');
  return jwt.sign(
    { userId, scopes, clientId, tokenType: 'mcp_oauth' },
    secret,
    { expiresIn: '1h', issuer: 'hookedin-mcp', audience: 'hookedin-mcp' }
  );
}

export function verifyAccessToken(token: string): { userId: string; scopes: string[]; clientId: string } | null {
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;
  try {
    const payload = jwt.verify(token, secret, {
      issuer: 'hookedin-mcp',
      audience: 'hookedin-mcp',
    }) as jwt.JwtPayload & { userId?: string; scopes?: string[]; clientId?: string; tokenType?: string };
    if (
      payload.tokenType !== 'mcp_oauth' ||
      !payload.userId ||
      !payload.clientId ||
      !Array.isArray(payload.scopes) ||
      !payload.scopes.every((scope) => MCP_SCOPES.includes(scope as (typeof MCP_SCOPES)[number]))
    ) return null;
    return { userId: payload.userId, scopes: payload.scopes, clientId: payload.clientId };
  } catch {
    return null;
  }
}
