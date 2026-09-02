import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pool: Pool | undefined;
  initialized: boolean;
};

// Lazy initialization function
function initializePrisma(): PrismaClient {
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }

  if (!globalForPrisma.initialized) {
    globalForPrisma.initialized = true;

    if (!connectionString) {
      throw new Error('[Prisma] DATABASE_URL environment variable is required');
    }

    try {
      // Create Pool instance first
      const pool = globalForPrisma.pool ?? new Pool({
        connectionString,
        ssl: {
          rejectUnauthorized: false
        },
      });

      if (process.env.NODE_ENV !== 'production') {
        globalForPrisma.pool = pool;
      }

      // Pass Pool instance to PrismaPg adapter
      const adapter = new PrismaPg(pool);

      globalForPrisma.prisma = new PrismaClient({
        adapter,
        log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
      });

      console.log('[Prisma] Successfully initialized with PrismaPg adapter');
    } catch (error) {
      console.error('[Prisma] Failed to initialize:', error);
      throw error;
    }
  }

  return globalForPrisma.prisma!;
}

// Export a proxy that initializes on first access
export const prisma = new Proxy({} as PrismaClient, {
  get(target, prop) {
    const client = initializePrisma();
    return (client as any)[prop];
  },
});
