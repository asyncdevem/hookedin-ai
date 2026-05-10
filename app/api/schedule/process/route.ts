import { NextRequest, NextResponse } from 'next/server';
import { forceRunScheduler } from '@/lib/scheduler-manager';

// This endpoint can be called by external cron services or manually
// The scheduler also runs automatically via middleware on API requests

const CRON_SECRET = process.env.CRON_SECRET || 'change-me-in-production';

export async function GET(req: NextRequest) {
  try {
    // Verify authorization
    const authHeader = req.headers.get('authorization');
    
    if (authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    console.log('[Cron] Processing scheduled posts triggered at', new Date().toISOString());

    // Force run the scheduler
    const result = await forceRunScheduler();

    return NextResponse.json({
      success: true,
      message: 'Scheduled posts processing completed',
      processed: result.processed,
      failed: result.failed,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[Cron] Process scheduled posts error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to process scheduled posts',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// Support POST for manual triggers
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    console.log('[Manual] Processing scheduled posts triggered at', new Date().toISOString());

    const result = await forceRunScheduler();

    return NextResponse.json({
      success: true,
      message: 'Scheduled posts processing completed (manual trigger)',
      processed: result.processed,
      failed: result.failed,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[Manual] Process scheduled posts error:', error);
    return NextResponse.json(
      { error: 'Failed to process scheduled posts' },
      { status: 500 }
    );
  }
}
