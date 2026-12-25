import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth';

/**
 * Next.js Proxy for Global Authentication
 * 
 * This proxy intercepts API requests and enforces authentication
 * across all protected routes. Uses the newer proxy.ts approach
 * instead of middleware.ts.
 * 
 * SECURITY: Centralized auth enforcement prevents missing auth checks
 */

// Public routes that don't require authentication
const publicPaths = [
  '/api/auth/login',
  '/api/auth/signup',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/verify-email',
  '/api/auth/resend-verification',
  '/api/auth/github',
  '/api/auth/github/callback',
  '/api/auth/linkedin',
  '/api/auth/linkedin/callback',
  '/api/auth/mobile/request-code',
  '/api/auth/mobile/verify-code',
  '/api/auth/mobile/refresh',
  '/api/blogs',
  '/api/coupons/redeem',
  '/api/mcp', // MCP server endpoint - uses API key authentication
  '/api/oauth', // OAuth protocol endpoints authenticate clients and grants themselves
  '/api/pricing', // Public pricing information
  '/api/webhooks/qstash', // QStash webhook - uses signature verification
  '/api/og-assets/generate', // Image generation endpoint - called internally by /api/og-assets/create
];

// Cron endpoints (protected by QStash signature verification in route)
const cronPaths = [
  '/api/cron/reset-credits',
  '/api/cron/reset-scheduling-count',
  '/api/cron/media-retention',
];

// Admin-only routes (require admin role)
const adminPaths = [
  '/api/admin',
  '/api/platform-admin',
];

/**
 * Check if a path matches any pattern in the list
 */
function matchesPath(pathname: string, paths: string[]): boolean {
  return paths.some(path => {
    if (path.endsWith('*')) {
      // Wildcard matching
      return pathname.startsWith(path.slice(0, -1));
    }
    return pathname === path || pathname.startsWith(`${path}/`);
  });
}

/**
 * Extract user ID from JWT token in Authorization header or cookie
 */
function getUserFromRequest(request: NextRequest): { userId: string } | null {
  // Try Authorization header first (Bearer token)
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    if (payload?.userId) {
      return { userId: payload.userId };
    }
  }

  // Fallback to auth-token cookie (httpOnly cookie set by login)
  const cookieToken = request.cookies.get('auth-token')?.value;
  if (cookieToken) {
    const payload = verifyToken(cookieToken);
    if (payload?.userId) {
      return { userId: payload.userId };
    }
  }

  return null;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip authentication for non-API routes
  if (!pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  // Allow public paths
  if (matchesPath(pathname, publicPaths)) {
    return NextResponse.next();
  }

  // Allow cron endpoints (they have their own QStash verification)
  if (matchesPath(pathname, cronPaths)) {
    return NextResponse.next();
  }

  // Check authentication for protected routes
  const user = getUserFromRequest(request);

  if (!user) {
    console.warn(`[Proxy] Unauthorized request to ${pathname}`);
    return NextResponse.json(
      { error: 'Unauthorized. Please provide a valid authentication token.' },
      { status: 401 }
    );
  }

  // Check admin access for admin routes
  if (matchesPath(pathname, adminPaths)) {
    // Admin check will be done in the route handler itself
    // Here we just ensure they're authenticated
    // (Admin role verification requires DB lookup which we avoid in proxy)
  }

  // Add user ID to request headers for downstream handlers
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-user-id', user.userId);
  requestHeaders.set('x-authenticated', 'true');

  // Continue with authenticated request
  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

/**
 * Matcher configuration
 * Only apply proxy to API routes
 */
export const config = {
  matcher: '/api/:path*',
};
