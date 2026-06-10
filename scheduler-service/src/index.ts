import cron from 'node-cron';
import { processScheduledPosts } from './scheduler.js';
import config from './config.js';
import logger from './logger.js';

let isProcessing = false;

/**
 * Main scheduler task that runs every minute
 */
async function runScheduler() {
  if (isProcessing) {
    logger.warn('Previous scheduler run still in progress, skipping this cycle');
    return;
  }

  isProcessing = true;
  const startTime = Date.now();

  try {
    logger.debug('Starting scheduler cycle');
    const result = await processScheduledPosts();
    const duration = Date.now() - startTime;

    if (result.processed > 0 || result.failed > 0) {
      logger.info('Scheduler cycle completed', {
        processed: result.processed,
        failed: result.failed,
        duration: `${duration}ms`,
      });
    } else {
      logger.debug(`Scheduler cycle completed (no posts) in ${duration}ms`);
    }
  } catch (error) {
    logger.error('Scheduler cycle failed', error);
  } finally {
    isProcessing = false;
  }
}

/**
 * Initialize and start the scheduler service
 */
async function startScheduler() {
  logger.info(`${config.serviceName} starting...`);
  logger.info(`Scheduler interval: ${config.schedulerInterval}ms (${config.schedulerInterval / 1000}s)`);
  logger.info(`Timezone: ${config.timezone}`);
  logger.info(`Log level: ${config.logLevel}`);

  // Run once immediately on startup
  logger.info('Running initial scheduler cycle...');
  await runScheduler();

  // Schedule to run every minute
  cron.schedule('* * * * *', () => {
    runScheduler();
  });

  logger.info(`${config.serviceName} is running - checking for scheduled posts every minute`);
  logger.info('Press Ctrl+C to stop');
}

/**
 * Graceful shutdown
 */
process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection', { reason, promise });
});

// Start the service
startScheduler().catch((error) => {
  logger.error('Failed to start scheduler service', error);
  process.exit(1);
});
