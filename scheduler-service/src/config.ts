import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Database
  databaseUrl: process.env.DATABASE_URL || '',
  
  // Scheduler
  schedulerInterval: parseInt(process.env.SCHEDULER_INTERVAL || '60000', 10),
  
  // Timezone
  timezone: process.env.TZ || 'UTC',
  
  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',
  
  // Service
  serviceName: process.env.SERVICE_NAME || 'HookedIn Scheduler',
  servicePort: parseInt(process.env.SERVICE_PORT || '3001', 10),
};

// Validate required config
if (!config.databaseUrl) {
  throw new Error('DATABASE_URL is required in .env file');
}

export default config;
