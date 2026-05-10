import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Lightweight endpoint to check if any posts need processing
// This is faster and cheaper than running the full scheduler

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

    return NextResponse.json({
      hasPosts: count > 0,
      count,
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
