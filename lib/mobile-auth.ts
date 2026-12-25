import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import { verifyToken } from './auth';

export const MOBILE_CODE_EXPIRY_MINUTES = 10;
export const MOBILE_CODE_MAX_ATTEMPTS = 5;
export const MOBILE_REFRESH_EXPIRY_DAYS = 30;

export function hashSecret(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/** Generates a 6-digit numeric string using Node's CSPRNG. */
export function generateSixDigitCode(): string {
  const num = crypto.randomInt(0, 1_000_000);
  return num.toString().padStart(6, '0');
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export function getAuthFromRequest(req: NextRequest): { userId: string; sessionId?: string; typ?: string } | null {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    if (payload?.userId) return payload;
  }
  const cookieToken = req.cookies.get('auth-token')?.value;
  if (cookieToken) {
    const payload = verifyToken(cookieToken);
    if (payload?.userId) return payload;
  }
  return null;
}
