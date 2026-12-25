import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyToken } from '@/lib/auth';
import { auditLog } from '@/lib/mcp-security';
import { checkDistributedRateLimit, checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { prisma } from '@/lib/prisma';
import { parseJsonObjectBody, readLimitedBody, RequestBodyTooLargeError } from '@/lib/request-body';
import { logActivity } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

const revokeSchema = z.object({ id: z.string().uuid() });

async function getActiveUserId(req: NextRequest): Promise<string | null> {
  const authorization = req.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return null;
  const payload = verifyToken(authorization.slice(7));
  if (!payload?.userId) return null;
  const user = await prisma.users.findUnique({
    where: { id: payload.userId },
    select: { is_active: true },
  });
  return user?.is_active ? payload.userId : null;
}

export async function GET(req: NextRequest) {
  const limit = await checkRateLimit(req, 'api');
  if (!limit.allowed && limit.retryAfter) return createRateLimitResponse(limit.retryAfter);
  const userId = await getActiveUserId(req);
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const grants = await prisma.mcp_oauth_grants.findMany({
    where: { user_id: userId, revoked_at: null, refresh_expires_at: { gt: new Date() } },
    orderBy: { created_at: 'desc' },
    select: {
      id: true,
      client_id: true,
      scopes: true,
      created_at: true,
      refresh_expires_at: true,
    },
  });
  const clients = await prisma.mcp_oauth_clients.findMany({
    where: { client_id: { in: grants.map((grant) => grant.client_id) } },
    select: { client_id: true, client_name: true },
  });
  const names = new Map(clients.map((client) => [client.client_id, client.client_name]));
  return NextResponse.json({
    grants: grants.map((grant) => ({
      id: grant.id,
      clientName: names.get(grant.client_id) || 'Unknown application',
      scopes: grant.scopes,
      createdAt: grant.created_at,
      expiresAt: grant.refresh_expires_at,
    })),
  });
}

export async function DELETE(req: NextRequest) {
  const limit = await checkRateLimit(req, 'api');
  if (!limit.allowed && limit.retryAfter) return createRateLimitResponse(limit.retryAfter);
  const userId = await getActiveUserId(req);
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let input: z.infer<typeof revokeSchema>;
  try {
    const body = parseJsonObjectBody(await readLimitedBody(req, 8 * 1024));
    input = revokeSchema.parse(body);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof RequestBodyTooLargeError ? 'Request too large' : 'Invalid request' },
      { status: error instanceof RequestBodyTooLargeError ? 413 : 400 }
    );
  }

  const changed = await prisma.mcp_oauth_grants.updateMany({
    where: { id: input.id, user_id: userId, revoked_at: null },
    data: { revoked_at: new Date(), updated_at: new Date() },
  });
  if (!changed.count) return NextResponse.json({ error: 'Grant not found' }, { status: 404 });

  await Promise.all([
    logActivity(userId, 'revoke_mcp_oauth_grant', { grantId: input.id }, req),
    auditLog(userId, 'oauth_revoke', { grantId: input.id }),
  ]);
  return NextResponse.json({ success: true });
}
