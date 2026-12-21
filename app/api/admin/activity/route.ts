import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyAdmin } from '@/lib/admin-auth';
import type { Prisma } from '@prisma/client';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');
  const action = searchParams.get('action');
  const limit = Math.min(500, Math.max(1, parseInt(searchParams.get('limit') || '100', 10) || 100));

  const where: Prisma.activity_logsWhereInput = {};
  if (userId) where.user_id = userId;
  if (action) where.action = action;

  const activities = await prisma.activity_logs.findMany({
    where,
    take: limit,
    orderBy: { created_at: 'desc' },
    include: {
      users: {
        select: {
          email: true,
          name: true,
        },
      },
    },
  });

  return NextResponse.json(activities);
}

