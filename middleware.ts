import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// This middleware runs on every request
export function middleware(request: NextRequest) {
  // Only trigger scheduler check on API routes (not on static files or pages)
  if (request.nextUrl.pathname.startsWith('/api/')) {
    // Trigger scheduler check asynchronously (don't block the request)
    // We'll use a header to signal the API route to check the scheduler
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-check-scheduler', 'true');
    
    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: '/api/:path*',
};
