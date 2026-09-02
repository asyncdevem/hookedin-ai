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

  const users = await prisma.users.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      niche: true,
      default_tone: true,
      role: true,
      is_active: true,
      last_login_at: true,
      created_at: true,
      _count: {
        select: {
          posts: true,
          api_keys: true,
        },
      },
    },
    orderBy: { created_at: 'desc' },
  });

  return NextResponse.json(users);
}

