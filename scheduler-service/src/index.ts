import cron from 'node-cron';
import express from 'express';
import { processScheduledPosts } from './scheduler.js';
import config from './config.js';
import logger from './logger.js';

let isProcessing = false;
let lastRunTime: Date | null = null;
let lastRunResult = { processed: 0, failed: 0 };
let totalRuns = 0;
let totalProcessed = 0;
let totalFailed = 0;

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
  totalRuns++;

  try {
    logger.debug('Starting scheduler cycle');
    const result = await processScheduledPosts();
    const duration = Date.now() - startTime;

    lastRunTime = new Date();
    lastRunResult = result;
    totalProcessed += result.processed;
    totalFailed += result.failed;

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
}

/**
 * Start HTTP health check server
 */
function startHealthServer() {
  const app = express();
  const port = config.servicePort;

  // Health check endpoint
  app.get('/', (req, res) => {
    const uptime = process.uptime();
    const uptimeHours = Math.floor(uptime / 3600);
    const uptimeMinutes = Math.floor((uptime % 3600) / 60);

    res.json({
      status: 'running',
      service: config.serviceName,
      version: '1.0.0',
      uptime: {
        seconds: Math.floor(uptime),
        formatted: `${uptimeHours}h ${uptimeMinutes}m`,
      },
      scheduler: {
        isProcessing,
        lastRun: lastRunTime,
        lastResult: lastRunResult,
        totalRuns,
        totalProcessed,
        totalFailed,
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Detailed status endpoint
  app.get('/status', (req, res) => {
    res.json({
      status: 'healthy',
      service: config.serviceName,
      version: '1.0.0',
      uptime: process.uptime(),
      scheduler: {
        intervalMs: config.schedulerInterval,
        isProcessing,
        lastRun: lastRunTime,
        lastResult: lastRunResult,
        statistics: {
          totalRuns,
          totalProcessed,
          totalFailed,
          successRate: totalRuns > 0 ? ((totalProcessed / (totalProcessed + totalFailed)) * 100).toFixed(2) + '%' : 'N/A',
        },
      },
      environment: {
        nodeVersion: process.version,
        platform: process.platform,
        timezone: config.timezone,
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.listen(port, () => {
    logger.info(`Health check server running on http://localhost:${port}`);
    logger.info(`Visit http://api.hookedin.zeppelinlabs.digital:${port} to check status`);
  });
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
process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught exception', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
  logger.error('Unhandled rejection', { reason, promise });
});

// Start the services
startScheduler().catch((error) => {
  logger.error('Failed to start scheduler service', error);
  process.exit(1);
});

startHealthServer();
