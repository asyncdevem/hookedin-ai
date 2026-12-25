export const SITE_NAME = 'HookedIn';
export const SITE_DESCRIPTION =
  'Write, format and schedule LinkedIn posts with AI that sounds like you. Free LinkedIn formatter included.';
export const SITE_LOGO_PATH = '/assets/logo.png';

/**
 * Canonical public origin, used for canonical URLs, sitemap, RSS and JSON-LD.
 * NEXT_PUBLIC_APP_URL is the source of truth; Vercel's production domain is the fallback.
 */
export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through
    }
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'http://localhost:3000';
}

export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl()).toString();
}

/** Serializes JSON-LD safely for a <script> tag (no "</script>" breakout). */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

export function organizationJsonLd() {
  return {
    '@type': 'Organization',
    '@id': `${siteUrl()}/#organization`,
    name: SITE_NAME,
    url: siteUrl(),
    logo: { '@type': 'ImageObject', url: absoluteUrl(SITE_LOGO_PATH) },
  };
}
