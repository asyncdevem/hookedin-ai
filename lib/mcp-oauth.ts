import crypto from 'crypto';
import jwt from 'jsonwebtoken';

export const MCP_SCOPES = ['posts:read', 'posts:write', 'linkedin:publish', 'schedule:write', 'admin:blog'] as const;

export function hashSecret(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function verifyPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  const challenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return crypto.timingSafeEqual(Buffer.from(challenge), Buffer.from(codeChallenge));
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
    if (payload.tokenType !== 'mcp_oauth' || !payload.userId) return null;
    return { userId: payload.userId, scopes: payload.scopes || [], clientId: payload.clientId || '' };
  } catch {
    return null;
  }
}
