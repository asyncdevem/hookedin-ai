import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyAdmin } from '@/lib/admin-auth';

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
  const limit = parseInt(searchParams.get('limit') || '100');

  const where: any = {};
  if (userId) where.userId = userId;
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

