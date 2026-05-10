/**
 * Scheduler Configuration
 * 
 * This config adapts based on deployment mode:
 * - OPEN_SOURCE: Self-hosted, user's own infrastructure
 * - HOSTED: SaaS model, shared infrastructure
 */

export type DeploymentMode = 'OPEN_SOURCE' | 'HOSTED';
export type SchedulerStrategy = 'AGGRESSIVE' | 'BALANCED' | 'CONSERVATIVE';

interface SchedulerConfig {
  mode: DeploymentMode;
  strategy: SchedulerStrategy;
  
  // Time slot configuration
  timeSlots: {
    businessHours: {
      start: number; // 0-23 (hour)
      end: number;   // 0-23 (hour)
      intervalMinutes: number;
    };
    nightHours: {
      start: number;
      end: number;
      intervalMinutes: number;
    };
  };
  
  // Feature flags
  features: {
    checkBeforeProcess: boolean;
    batchProcessing: boolean;
    priorityQueue: boolean;
    multiTenant: boolean;
  };
  
  // Limits (for hosted mode)
  limits?: {
    maxPostsPerUser: number;
    maxPostsPerDay: number;
    maxConcurrentProcessing: number;
  };
}

// Get deployment mode from environment
const getDeploymentMode = (): DeploymentMode => {
  return (process.env.DEPLOYMENT_MODE as DeploymentMode) || 'HOSTED';
};

// Get scheduler strategy from environment
const getSchedulerStrategy = (): SchedulerStrategy => {
  return (process.env.SCHEDULER_STRATEGY as SchedulerStrategy) || 'BALANCED';
};

// Configuration presets
const CONFIGS: Record<DeploymentMode, Record<SchedulerStrategy, SchedulerConfig>> = {
  OPEN_SOURCE: {
    AGGRESSIVE: {
      mode: 'OPEN_SOURCE',
      strategy: 'AGGRESSIVE',
      timeSlots: {
        businessHours: {
          start: 0,
          end: 23,
          intervalMinutes: 1, // Every minute, 24/7
        },
        nightHours: {
          start: 0,
          end: 0,
          intervalMinutes: 1,
        },
      },
      features: {
        checkBeforeProcess: true,
        batchProcessing: true,
        priorityQueue: false,
        multiTenant: false,
      },
    },
    BALANCED: {
      mode: 'OPEN_SOURCE',
      strategy: 'BALANCED',
      timeSlots: {
        businessHours: {
          start: 6,
          end: 23,
          intervalMinutes: 1, // Every minute during business hours
        },
        nightHours: {
          start: 23,
          end: 6,
          intervalMinutes: 5, // Every 5 minutes at night
        },
      },
      features: {
        checkBeforeProcess: true,
        batchProcessing: true,
        priorityQueue: false,
        multiTenant: false,
      },
    },
    CONSERVATIVE: {
      mode: 'OPEN_SOURCE',
      strategy: 'CONSERVATIVE',
      timeSlots: {
        businessHours: {
          start: 6,
          end: 23,
          intervalMinutes: 2, // Every 2 minutes
        },
        nightHours: {
          start: 23,
          end: 6,
          intervalMinutes: 10, // Every 10 minutes at night
        },
      },
      features: {
        checkBeforeProcess: true,
        batchProcessing: false,
        priorityQueue: false,
        multiTenant: false,
      },
    },
  },
  HOSTED: {
    AGGRESSIVE: {
      mode: 'HOSTED',
      strategy: 'AGGRESSIVE',
      timeSlots: {
        businessHours: {
          start: 6,
          end: 23,
          intervalMinutes: 1,
        },
        nightHours: {
          start: 23,
          end: 6,
          intervalMinutes: 5,
        },
      },
      features: {
        checkBeforeProcess: true,
        batchProcessing: true,
        priorityQueue: true,
        multiTenant: true,
      },
      limits: {
        maxPostsPerUser: 100,
        maxPostsPerDay: 10,
        maxConcurrentProcessing: 20,
      },
    },
    BALANCED: {
      mode: 'HOSTED',
      strategy: 'BALANCED',
      timeSlots: {
        businessHours: {
          start: 6,
          end: 23,
          intervalMinutes: 2, // Every 2 minutes (saves costs)
        },
        nightHours: {
          start: 23,
          end: 6,
          intervalMinutes: 10, // Every 10 minutes at night
        },
      },
      features: {
        checkBeforeProcess: true,
        batchProcessing: true,
        priorityQueue: true,
        multiTenant: true,
      },
      limits: {
        maxPostsPerUser: 50,
        maxPostsPerDay: 5,
        maxConcurrentProcessing: 10,
      },
    },
    CONSERVATIVE: {
      mode: 'HOSTED',
      strategy: 'CONSERVATIVE',
      timeSlots: {
        businessHours: {
          start: 6,
          end: 23,
          intervalMinutes: 5, // Every 5 minutes
        },
        nightHours: {
          start: 23,
          end: 6,
          intervalMinutes: 15, // Every 15 minutes at night
        },
      },
      features: {
        checkBeforeProcess: true,
        batchProcessing: false,
        priorityQueue: false,
        multiTenant: true,
      },
      limits: {
        maxPostsPerUser: 30,
        maxPostsPerDay: 3,
        maxConcurrentProcessing: 5,
      },
    },
  },
};

// Get current configuration
export const getSchedulerConfig = (): SchedulerConfig => {
  const mode = getDeploymentMode();
  const strategy = getSchedulerStrategy();
  return CONFIGS[mode][strategy];
};

// Helper to generate cron expression
export const getCronExpression = (config: SchedulerConfig): string[] => {
  const expressions: string[] = [];
  
  const { businessHours, nightHours } = config.timeSlots;
  
  // Business hours cron
  if (businessHours.intervalMinutes === 1) {
    expressions.push(`* ${businessHours.start}-${businessHours.end} * * *`);
  } else {
    expressions.push(`*/${businessHours.intervalMinutes} ${businessHours.start}-${businessHours.end} * * *`);
  }
  
  // Night hours cron (if different from business hours)
  if (nightHours.start !== businessHours.start || nightHours.end !== businessHours.end) {
    const nightStart = nightHours.start;
    const nightEnd = nightHours.end === 0 ? 23 : nightHours.end;
    
    if (nightHours.intervalMinutes === 1) {
      expressions.push(`* ${nightStart}-${nightEnd} * * *`);
    } else {
      expressions.push(`*/${nightHours.intervalMinutes} ${nightStart}-${nightEnd} * * *`);
    }
  }
  
  return expressions;
};

// Export current config
export const schedulerConfig = getSchedulerConfig();
export const cronExpressions = getCronExpression(schedulerConfig);

// Log configuration on startup
if (typeof window === 'undefined') {
  console.log('[Scheduler Config] Mode:', schedulerConfig.mode);
  console.log('[Scheduler Config] Strategy:', schedulerConfig.strategy);
  console.log('[Scheduler Config] Cron expressions:', cronExpressions);
}
