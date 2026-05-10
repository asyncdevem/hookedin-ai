/**
 * Scheduler Manager - Database-driven scheduling
 * This approach uses a "last_check" timestamp in the database to coordinate
 * scheduling across multiple serverless instances without external cron
 */

import { prisma } from './prisma';
import { processScheduledPosts } from './scheduler';

const SCHEDULER_INTERVAL = 60 * 1000; // 1 minute in milliseconds
const SCHEDULER_LOCK_KEY = 'scheduler_last_run';

/**
 * Check if we should run the scheduler and execute if needed
 * This is called from API routes to trigger scheduling opportunistically
 */
export async function checkAndRunScheduler(): Promise<boolean> {
  try {
    const now = new Date();
    
    // Get the last run time from a simple key-value store in the database
    // We'll use a special user record or create a settings table
    const lastRun = await getLastSchedulerRun();
    
    if (!lastRun || (now.getTime() - lastRun.getTime()) >= SCHEDULER_INTERVAL) {
      // Time to run the scheduler
      console.log('[Scheduler Manager] Time to run scheduler');
      
      // Update the last run time first (optimistic locking)
      await setLastSchedulerRun(now);
      
      // Run the scheduler in the background (don't await)
      processScheduledPosts()
        .then(result => {
          console.log('[Scheduler Manager] Completed:', result);
        })
        .catch(error => {
          console.error('[Scheduler Manager] Error:', error);
        });
      
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('[Scheduler Manager] Check error:', error);
    return false;
  }
}

/**
 * Get the last scheduler run time from database
 */
async function getLastSchedulerRun(): Promise<Date | null> {
  try {
    // We'll store this in the ActivityLog table with a special action
    const lastRun = await prisma.activityLog.findFirst({
      where: {
        action: 'SCHEDULER_RUN',
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        createdAt: true,
      },
    });
    
    return lastRun ? lastRun.createdAt : null;
  } catch (error) {
    console.error('[Scheduler Manager] Error getting last run:', error);
    return null;
  }
}

/**
 * Set the last scheduler run time in database
 */
async function setLastSchedulerRun(timestamp: Date): Promise<void> {
  try {
    // Create a system user ID or use a special marker
    // For now, we'll create an activity log without a user
    await prisma.$executeRaw`
      INSERT INTO activity_logs (id, user_id, action, metadata, created_at)
      SELECT 
        gen_random_uuid(),
        (SELECT id FROM users WHERE role = 'admin' LIMIT 1),
        'SCHEDULER_RUN',
        '{"timestamp": "' || ${timestamp.toISOString()} || '"}',
        ${timestamp}
      WHERE EXISTS (SELECT 1 FROM users WHERE role = 'admin' LIMIT 1)
    `;
  } catch (error) {
    console.error('[Scheduler Manager] Error setting last run:', error);
  }
}

/**
 * Force run the scheduler immediately (for manual triggers)
 */
export async function forceRunScheduler(): Promise<{ processed: number; failed: number }> {
  console.log('[Scheduler Manager] Force running scheduler');
  await setLastSchedulerRun(new Date());
  return await processScheduledPosts();
}
