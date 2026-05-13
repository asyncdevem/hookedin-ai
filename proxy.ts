import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// CORS configuration
const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [
  'http://localhost:3000',
  'https://hookedin.app',
];

// This proxy runs on every request
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/')) {
    // Handle preflight requests
    if (request.method === 'OPTIONS') {
      const origin = request.headers.get('origin') || '';
      const isAllowed = allowedOrigins.some(allowed => 
        origin === allowed || origin.endsWith(allowed.replace('https://', '').replace('http://', ''))
      );

      const headers = new Headers();
      return new NextResponse(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': isAllowed || process.env.NODE_ENV === 'development' ? origin || '*' : allowedOrigins[0],
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    // Trigger scheduler check asynchronously (don't block the request)
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-check-scheduler', 'true');

    // Set CORS headers
    const origin = request.headers.get('origin') || '';
    const isAllowed = allowedOrigins.some(allowed =>
      origin === allowed || origin.endsWith(allowed.replace('https://', '').replace('http://', ''))
    );

    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });

    response.headers.set('Access-Control-Allow-Origin', isAllowed || process.env.NODE_ENV === 'development' ? origin || '*' : allowedOrigins[0]);
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/api/:path*',
};
