import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pool: Pool | undefined;
  adapter: PrismaPg | undefined;
  initialized: boolean;
};

// Lazy initialization function
function initializePrisma(): PrismaClient {
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }

  if (!globalForPrisma.initialized) {
    globalForPrisma.initialized = true;

    if (connectionString) {
      try {
        const pool = new Pool({
          connectionString,
          ssl: {
            rejectUnauthorized: false
          },
          max: 20,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 5000,
        });

        const adapter = new PrismaPg(pool);
        globalForPrisma.pool = pool;
        globalForPrisma.adapter = adapter;

        globalForPrisma.prisma = new PrismaClient({
          adapter,
          log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
        });
      } catch (error) {
        console.error('[Prisma] Failed to initialize with adapter:', error);
        // Fallback to client without adapter (will fail at runtime but allows build)
        globalForPrisma.prisma = new PrismaClient({
          log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
        });
      }
    } else {
      console.warn('[Prisma] DATABASE_URL not set');
      globalForPrisma.prisma = new PrismaClient({
        log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
      });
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
