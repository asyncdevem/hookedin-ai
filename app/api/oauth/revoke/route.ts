import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashSecret } from '@/lib/mcp-oauth';

export async function POST(req: NextRequest) {
  const params = (req.headers.get('content-type') || '').includes('application/json')
    ? await req.json()
    : Object.fromEntries(await req.formData());
  const token = String(params.token || '');
  if (!token) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const tokenHash = hashSecret(token);
  await prisma.mcp_oauth_grants.updateMany({
    where: { OR: [{ refresh_token_hash: tokenHash }, { access_token_hash: tokenHash }], revoked_at: null },
    data: { revoked_at: new Date(), updated_at: new Date() },
  });
  return NextResponse.json({ success: true });
}
