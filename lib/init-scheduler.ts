/**
 * Scheduler initialization module
 * This file is imported once to start the background scheduler
 */

import { initializeScheduler } from './scheduler';

// Only initialize on the server side
if (typeof window === 'undefined') {
  // Initialize the scheduler when this module is imported
  initializeScheduler();
}

export {};
