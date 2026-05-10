import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Lightweight endpoint to check if any posts need processing
// Returns next scheduled time for intelligent scheduling optimization

const CRON_SECRET = process.env.CRON_SECRET || 'change-me-in-production';

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();

    // Quick count query - very fast, minimal cost
    const count = await prisma.scheduledPost.count({
      where: {
        status: 'pending',
        scheduledFor: {
          lte: now,
        },
      },
    });

    // Find the next scheduled post time for optimization
    const nextPost = await prisma.scheduledPost.findFirst({
      where: {
        status: 'pending',
        scheduledFor: {
          gt: now,
        },
      },
      orderBy: {
        scheduledFor: 'asc',
      },
      select: {
        scheduledFor: true,
      },
    });

    // Calculate minutes until next post
    let minutesUntilNext = null;
    let recommendedInterval = 'default'; // default, hourly, or skip
    
    if (nextPost) {
      const diffMs = new Date(nextPost.scheduledFor).getTime() - now.getTime();
      minutesUntilNext = Math.ceil(diffMs / 60000); // Round up to nearest minute
      
      // Recommend interval based on next post time
      if (minutesUntilNext > 60) {
        recommendedInterval = 'hourly'; // Check every hour if next post is >1 hour away
      } else if (minutesUntilNext > 10) {
        recommendedInterval = 'default'; // Use default interval (2-10 min)
      } else {
        recommendedInterval = 'frequent'; // Check every 2 min if post is soon
      }
    } else {
      // No posts scheduled at all
      recommendedInterval = 'skip';
    }

    return NextResponse.json({
      hasPosts: count > 0,
      count,
      nextScheduledAt: nextPost?.scheduledFor || null,
      minutesUntilNext,
      recommendedInterval,
      timestamp: now.toISOString(),
    });
  } catch (error) {
    console.error('Check scheduled posts error:', error);
    return NextResponse.json(
      { error: 'Failed to check scheduled posts' },
      { status: 500 }
    );
  }
}
