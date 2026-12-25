'use client';

// Browser helpers for the admin panel. All admin API routes expect the JWT in
// the Authorization header, so plain <a href> links cannot reach them.

function authHeaders(init?: HeadersInit): Headers {
  const headers = new Headers(init);
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return headers;
}

export function adminFetch(url: string, init: RequestInit = {}): Promise<Response> {
  return fetch(url, { ...init, headers: authHeaders(init.headers) });
}

/** Reads `{ error }` from a failed response, falling back to a generic message. */
export async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.error === 'string') return data.error;
  } catch {
    // Body was not JSON
  }
  return fallback;
}

/** Downloads an authenticated file (e.g. a CSV export). */
export async function downloadWithAuth(url: string, filename: string): Promise<void> {
  const res = await adminFetch(url);
  if (!res.ok) throw new Error(await errorMessage(res, 'Download failed'));
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}

/**
 * Opens an authenticated file in a new tab without putting the token in the URL.
 * The tab is opened synchronously so popup blockers allow it.
 */
export async function openWithAuth(url: string): Promise<void> {
  const tab = window.open('', '_blank');
  try {
    const res = await adminFetch(url);
    if (!res.ok) throw new Error(await errorMessage(res, 'Could not load file'));
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    if (tab) {
      tab.location.href = objectUrl;
    } else {
      window.location.href = objectUrl;
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
}

export const TIER_LABELS: Record<string, string> = {
  free: 'Free',
  pro: 'Pro',
  business: 'Business',
};

export function tierLabel(tier: string | null | undefined): string {
  if (!tier) return 'Free';
  const normalized = tier.trim().toLowerCase();
  if (normalized === 'business' || normalized === 'team' || normalized === 'enterprise') return 'Business';
  if (normalized === 'pro' || normalized === 'starter' || normalized === 'byok') return 'Pro';
  return TIER_LABELS[normalized] ?? 'Free';
}

export function formatDate(value: string | null | undefined, fallback = '—'): string {
  if (!value) return fallback;
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelative(value: string | null | undefined, fallback = 'Never'): string {
  if (!value) return fallback;
  const diffMs = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}
