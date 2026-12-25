import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { auditLog } from '@/lib/mcp-security';
import { hashSecret } from '@/lib/mcp-oauth';
import { parseJsonObjectBody, parseUniqueFormBody, readLimitedBody, RequestBodyTooLargeError } from '@/lib/request-body';

export async function POST(req: NextRequest) {
  const rateLimit = await checkRateLimit(req, 'oauth');
  if (!rateLimit.allowed && rateLimit.retryAfter) return createRateLimitResponse(rateLimit.retryAfter);
  const contentType = req.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json' && contentType !== 'application/x-www-form-urlencoded') {
    return NextResponse.json({ error: 'invalid_request' }, { status: 415 });
  }
  let params: Record<string, unknown>;
  try {
    const body = await readLimitedBody(req, 64 * 1024);
    params = contentType === 'application/json' ? parseJsonObjectBody(body) : parseUniqueFormBody(body);
  } catch (error) {
    return NextResponse.json(
      { error: 'invalid_request' },
      { status: error instanceof RequestBodyTooLargeError ? 413 : 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  const token = String(params.token || '');
  if (!token) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const tokenHash = hashSecret(token);
  const grant = await prisma.mcp_oauth_grants.findFirst({
    where: {
      OR: [
        { refresh_token_hash: tokenHash },
        { previous_refresh_token_hash: tokenHash },
        { access_token_hash: tokenHash },
      ],
      revoked_at: null,
    },
    select: { id: true, user_id: true },
  });
  await prisma.mcp_oauth_grants.updateMany({
    where: {
      OR: [
        { refresh_token_hash: tokenHash },
        { previous_refresh_token_hash: tokenHash },
        { access_token_hash: tokenHash },
      ],
      revoked_at: null,
    },
    data: { revoked_at: new Date(), updated_at: new Date() },
  });
  if (grant) await auditLog(grant.user_id, 'oauth_revoke', { grantId: grant.id });
  return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store', Pragma: 'no-cache' } });
}
