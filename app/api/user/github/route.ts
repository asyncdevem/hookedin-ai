import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * DELETE /api/user/github
 * Unlinks GitHub sign-in. Refused when GitHub is the only way to sign in,
 * so the user cannot lock themselves out.
 */
export async function DELETE(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const decoded = authHeader?.startsWith('Bearer ') ? verifyToken(authHeader.substring(7)) : null;
  if (!decoded?.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await prisma.users.findUnique({
    where: { id: decoded.userId },
    select: { id: true, github_id: true, password: true, linkedin_id: true },
  });
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }
  if (!user.github_id) {
    return NextResponse.json({ error: 'GitHub is not connected' }, { status: 400 });
  }
  if (!user.password && !user.linkedin_id) {
    return NextResponse.json(
      { error: 'Set a password first so you can still sign in after disconnecting GitHub.', code: 'password_required' },
      { status: 400 }
    );
  }

  await prisma.users.update({ where: { id: user.id }, data: { github_id: null } });
  await prisma.activity_logs.create({
    data: {
      id: crypto.randomUUID(),
      user_id: user.id,
      action: 'github_disconnected',
    },
  });

  return NextResponse.json({ success: true });
}
