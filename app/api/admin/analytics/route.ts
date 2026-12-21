import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyAdmin } from '@/lib/admin-auth';

// Force dynamic rendering - this route requires runtime data
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    activeUsers,
    totalPosts,
    postsToday,
    postsThisWeek,
    postsThisMonth,
    usersToday,
    usersThisWeek,
    usersThisMonth,
    totalBlogs,
    publishedBlogs,
    pendingPayments,
    recentActivity,
  ] = await Promise.all([
    prisma.users.count(),
    prisma.users.count({ where: { is_active: true } }),
    prisma.posts.count(),
    prisma.posts.count({ where: { created_at: { gte: today } } }),
    prisma.posts.count({ where: { created_at: { gte: weekAgo } } }),
    prisma.posts.count({ where: { created_at: { gte: monthAgo } } }),
    prisma.users.count({ where: { created_at: { gte: today } } }),
    prisma.users.count({ where: { created_at: { gte: weekAgo } } }),
    prisma.users.count({ where: { created_at: { gte: monthAgo } } }),
    prisma.blogs.count(),
    prisma.blogs.count({ where: { published: true } }),
    prisma.payment_proofs.count({ where: { status: 'pending' } }),
    prisma.activity_logs.findMany({
      take: 8,
      orderBy: { created_at: 'desc' },
      include: {
        users: {
          select: {
            email: true,
            name: true,
          },
        },
      },
    }),
  ]);

  const dailyPosts = await prisma.$queryRaw<Array<{ date: Date; count: bigint }>>`
    SELECT DATE(created_at) as date, COUNT(*)::int as count
    FROM posts
    WHERE created_at >= ${weekAgo}
    GROUP BY DATE(created_at)
    ORDER BY date DESC
  `;

  const topUsers = await prisma.users.findMany({
    take: 10,
    select: {
      id: true,
      email: true,
      name: true,
      _count: {
        select: { posts: true },
      },
    },
    orderBy: {
      posts: {
        _count: 'desc',
      },
    },
  });

  return NextResponse.json({
    overview: {
      totalUsers,
      activeUsers,
      totalPosts,
      postsToday,
      postsThisWeek,
      postsThisMonth,
      usersToday,
      usersThisWeek,
      usersThisMonth,
      totalBlogs,
      publishedBlogs,
      pendingPayments,
    },
    dailyPosts: dailyPosts.map((d: { date: Date; count: bigint }) => ({
      date: d.date,
      count: Number(d.count),
    })),
    topUsers,
    recentActivity: recentActivity.map((activity) => ({
      id: activity.id,
      action: activity.action,
      createdAt: activity.created_at,
      user: activity.users || { email: 'Unknown', name: 'Unknown User' }, // Map users -> user and add fallback
    })),
  });
}

