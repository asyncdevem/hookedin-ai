import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    // Verify authentication
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    // Check if user is admin
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get scheduler statistics
    const [totalPending, totalPosted, totalFailed, nextScheduled, lastProcessed] = await Promise.all([
      // Count pending posts
      prisma.scheduledPost.count({
        where: { status: 'pending' },
      }),
      
      // Count posted posts
      prisma.scheduledPost.count({
        where: { status: 'posted' },
      }),
      
      // Count failed posts
      prisma.scheduledPost.count({
        where: { status: 'failed' },
      }),
      
      // Get next scheduled post
      prisma.scheduledPost.findFirst({
        where: { 
          status: 'pending',
          scheduledFor: {
            gte: new Date(),
          },
        },
        orderBy: { scheduledFor: 'asc' },
        select: { scheduledFor: true },
      }),
      
      // Get last scheduler run from activity logs
      prisma.activityLog.findFirst({
        where: { action: 'SCHEDULER_RUN' },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
    ]);

    return NextResponse.json({
      totalPending,
      totalPosted,
      totalFailed,
      nextScheduled: nextScheduled?.scheduledFor || null,
      lastProcessed: lastProcessed?.createdAt || null,
    });
  } catch (error) {
    console.error('Get scheduler stats error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch scheduler stats' },
      { status: 500 }
    );
  }
}
