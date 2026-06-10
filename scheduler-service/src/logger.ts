import config from './config.js';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const levels: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const currentLevel = levels[config.logLevel as LogLevel] ?? levels.info;

function formatMessage(level: string, message: string, data?: any): string {
  const timestamp = new Date().toISOString();
  const dataStr = data ? ` ${JSON.stringify(data)}` : '';
  return `[${timestamp}] [${level.toUpperCase()}] ${message}${dataStr}`;
}

export const logger = {
  debug(message: string, data?: any) {
    if (currentLevel <= levels.debug) {
      console.debug(formatMessage('debug', message, data));
    }
  },
  
  info(message: string, data?: any) {
    if (currentLevel <= levels.info) {
      console.info(formatMessage('info', message, data));
    }
  },
  
  warn(message: string, data?: any) {
    if (currentLevel <= levels.warn) {
      console.warn(formatMessage('warn', message, data));
    }
  },
  
  error(message: string, error?: any) {
    if (currentLevel <= levels.error) {
      console.error(formatMessage('error', message, error));
      if (error?.stack) {
        console.error(error.stack);
      }
    }
  },
};

export default logger;
