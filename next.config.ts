import type { NextConfig } from "next";

const publicAppOrigin = process.env.NEXT_PUBLIC_APP_URL
  ? new URL(process.env.NEXT_PUBLIC_APP_URL).origin
  : null;

const nextConfig: NextConfig = {
  // Allow ngrok tunnels and other dev origins
  allowedDevOrigins: [
    'repeated-harmless-snugness.ngrok-free.dev',
  ],
  
  // SECURITY: Request body size limits to prevent DoS attacks
  experimental: {
    // Limit request body size to 10MB
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload'
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()'
          },
          {
            key: 'Content-Security-Policy',
            value: process.env.NODE_ENV === 'development' 
              ? [
                  // Development: Allow unsafe-inline for Next.js hot reload and dev tools
                  "default-src 'self'",
                  "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://va.vercel-scripts.com",
                  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
                  "img-src 'self' blob: data: https://*.linkedin.com https://*.licdn.com https://*.githubusercontent.com https://*.amazonaws.com",
                  "font-src 'self' data: https://fonts.gstatic.com",
                  "connect-src 'self' https://*.linkedin.com https://api.resend.com https://qstash.upstash.io https://vitals.vercel-insights.com ws://localhost:* wss://localhost:*",
                  "frame-ancestors 'self'",
                  "base-uri 'self'",
                  `form-action 'self'${publicAppOrigin ? ` ${publicAppOrigin}` : ''}`,
                  "object-src 'none'",
                ].join('; ')
              : [
                  // Production: Stricter CSP with nonce support
                  "default-src 'self'",
                  "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://va.vercel-scripts.com", // Next.js requires unsafe-eval and unsafe-inline, Vercel Analytics
                  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", // Tailwind requires unsafe-inline
                  "img-src 'self' blob: data: https://*.linkedin.com https://*.licdn.com https://*.githubusercontent.com https://*.amazonaws.com https://hookedin-media.s3.amazonaws.com",
                  "font-src 'self' data: https://fonts.gstatic.com",
                  "connect-src 'self' https://*.linkedin.com https://api.resend.com https://qstash.upstash.io https://www.google.com https://www.googletagmanager.com https://vitals.vercel-insights.com",
                  "frame-ancestors 'self'",
                  "base-uri 'self'",
                  `form-action 'self'${publicAppOrigin ? ` ${publicAppOrigin}` : ''}`,
                  "object-src 'none'",
                  "media-src 'self' blob: https://hookedin-media.s3.amazonaws.com",
                  "worker-src 'self' blob:",
                  "manifest-src 'self'",
                  "upgrade-insecure-requests",
                ].join('; ')
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          }
        ]
      }
    ];
  },
  
  // Security: Disable powered by header
  poweredByHeader: false,
  
  // Security: Enable React strict mode for better error detection
  reactStrictMode: true,
};

export default nextConfig;
