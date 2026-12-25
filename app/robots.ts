import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        // Blog cover images are served from /api/blogs/*; social and image crawlers must reach them.
        allow: ['/', '/api/blogs/'],
        disallow: [
          '/api/',
          '/admin',
          '/dashboard',
          '/settings',
          '/generate',
          '/schedule',
          '/media',
          '/ideas',
          '/templates',
          '/analytics',
          '/subscription',
          '/upgrade',
          '/payment',
          '/redeem',
          '/onboarding',
          '/connect-linkedin',
          '/reset-password',
          '/set-password',
          '/forgot-password',
          '/verify-email',
        ],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
