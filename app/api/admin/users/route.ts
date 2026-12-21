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
      subscription_tier: true,
      subscription_status: true,
      credits_remaining: true,
      credits_total: true,
      credits_reset_date: true,
      _count: {
        select: {
          posts: true,
          api_keys: true,
        },
      },
    },
    orderBy: { created_at: 'desc' },
  });

  // Transform to camelCase for frontend
  const transformedUsers = users.map(user => ({
    id: user.id,
    email: user.email,
    name: user.name,
    niche: user.niche,
    defaultTone: user.default_tone,
    role: user.role,
    isActive: user.is_active,
    lastLoginAt: user.last_login_at,
    createdAt: user.created_at,
    subscriptionTier: user.subscription_tier,
    subscriptionStatus: user.subscription_status,
    creditsRemaining: user.credits_remaining ?? 0,
    creditsTotal: user.credits_total ?? 0,
    creditsResetDate: user.credits_reset_date,
    _count: {
      posts: user._count.posts,
      apiKeys: user._count.api_keys,
    },
  }));

  return NextResponse.json(transformedUsers);
}

