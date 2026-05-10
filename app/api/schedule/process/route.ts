import { NextRequest, NextResponse } from 'next/server';
import { triggerScheduledPostProcessing } from '@/lib/scheduler';

// This endpoint can be called manually to trigger post processing
// The scheduler runs automatically every minute via node-cron
// This is kept for manual testing or external triggers

const CRON_SECRET = process.env.CRON_SECRET || 'change-me-in-production';

export async function POST(req: NextRequest) {
  try {
    // Verify cron secret for security
    const authHeader = req.headers.get('authorization');
    if (authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Trigger the scheduler manually
    await triggerScheduledPostProcessing();

    return NextResponse.json({
      success: true,
      message: 'Scheduled posts processing triggered',
    });
  } catch (error) {
    console.error('Process scheduled posts error:', error);
    return NextResponse.json(
      { error: 'Failed to process scheduled posts' },
      { status: 500 }
    );
  }
}

// Allow GET for testing purposes
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return NextResponse.json({
    message: 'Scheduler is running automatically every minute via node-cron. Use POST to manually trigger processing.',
    timestamp: new Date().toISOString(),
  });
}
