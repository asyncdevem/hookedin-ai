/**
 * Self-triggering scheduler system
 * This creates a chain of scheduled requests that keep the scheduler running
 * Works on any platform without requiring external cron services
 */

let isSchedulerRunning = false;
let schedulerInterval: NodeJS.Timeout | null = null;

/**
 * Start the self-triggering scheduler
 * This will make HTTP requests to the process endpoint every minute
 */
export function startScheduler(baseUrl: string) {
  if (isSchedulerRunning) {
    console.log('[Scheduler] Already running');
    return;
  }

  isSchedulerRunning = true;
  console.log('[Scheduler] Starting self-triggering scheduler');

  // Run immediately
  triggerProcessing(baseUrl);

  // Then run every minute
  schedulerInterval = setInterval(() => {
    triggerProcessing(baseUrl);
  }, 60 * 1000); // 60 seconds
}

/**
 * Stop the scheduler
 */
export function stopScheduler() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
  isSchedulerRunning = false;
  console.log('[Scheduler] Stopped');
}

/**
 * Trigger the processing endpoint
 */
async function triggerProcessing(baseUrl: string) {
  try {
    const url = `${baseUrl}/api/schedule/process`;
    const secret = process.env.CRON_SECRET || 'change-me-in-production';

    console.log('[Scheduler] Triggering processing at', new Date().toISOString());

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
    });

    if (response.ok) {
      const data = await response.json();
      console.log('[Scheduler] Processing completed:', data);
    } else {
      console.error('[Scheduler] Processing failed:', response.status, response.statusText);
    }
  } catch (error) {
    console.error('[Scheduler] Error triggering processing:', error);
  }
}

/**
 * Check if scheduler is running
 */
export function isSchedulerActive() {
  return isSchedulerRunning;
}
