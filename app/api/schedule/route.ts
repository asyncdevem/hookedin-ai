import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { checkAndRunScheduler } from '@/lib/scheduler-manager';

export async function GET(req: NextRequest) {
  try {
    // Check if we should run the scheduler (opportunistic scheduling)
    const shouldCheck = req.headers.get('x-check-scheduler');
    if (shouldCheck) {
      checkAndRunScheduler().catch(err => 
        console.error('[Schedule API] Scheduler check error:', err)
      );
    }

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

    // Get user's scheduled posts
    const scheduledPosts = await prisma.scheduledPost.findMany({
      where: { userId: decoded.userId },
      orderBy: { scheduledFor: 'asc' },
      select: {
        id: true,
        postContent: true,
        scheduledFor: true,
        status: true,
        linkedinPostId: true,
        errorMessage: true,
        createdAt: true,
        updatedAt: true,
        postAsPage: true,
        organizationName: true,
        hasMedia: true,
        mediaType: true,
        mediaUrl: true,
        mediaTitle: true,
        mediaDescription: true,
        mediaThumbnail: true,
      },
    });

    return NextResponse.json(scheduledPosts);
  } catch (error) {
    console.error('Get scheduled posts error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch scheduled posts' },
      { status: 500 }
    );
  }
}
