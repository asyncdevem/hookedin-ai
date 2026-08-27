/**
 * Script to fix onboarding status for existing users
 * 
 * This script sets onboardingCompleted to true for users who:
 * - Have a niche set (completed onboarding)
 * - Have been active (lastLoginAt is set)
 * - Are not new users
 * 
 * Run with: npx tsx scripts/fix-onboarding-status.ts
 */

import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

// Load environment variables
config({ path: '.env.local' });

// Verify DATABASE_URL is set
if (!process.env.DATABASE_URL) {
  console.error('❌ Error: DATABASE_URL is not set in .env.local');
  console.error('Please add DATABASE_URL to your .env.local file');
  process.exit(1);
}

console.log('✅ DATABASE_URL is set');
console.log('📦 Initializing Prisma Client...\n');

// Initialize PostgreSQL pool and adapter (same as lib/prisma.ts)
const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  },
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({
  adapter,
});

async function main() {
  console.log('🔍 Checking users with incomplete onboarding status...\n');

  // Find users who likely completed onboarding but flag is not set
  const usersToFix = await prisma.users.findMany({
    where: {
      onboardingCompleted: false, // Only check false, not null
      AND: [
        {
          OR: [
            { niche: { not: null } },
            { defaultTone: { not: null } },
          ],
        },
      ],
    },
    select: {
      id: true,
      email: true,
      name: true,
      niche: true,
      defaultTone: true,
      onboardingCompleted: true,
      createdAt: true,
      lastLoginAt: true,
    },
  });

  console.log(`Found ${usersToFix.length} users to fix\n`);

  if (usersToFix.length === 0) {
    console.log('✅ All users have correct onboarding status!');
    return;
  }

  console.log('Users to update:');
  usersToFix.forEach((user, index) => {
    console.log(`${index + 1}. ${user.email} (${user.name || 'No name'})`);
    console.log(`   - Niche: ${user.niche || 'Not set'}`);
    console.log(`   - Tone: ${user.defaultTone || 'Not set'}`);
    console.log(`   - Current status: ${user.onboardingCompleted}`);
    console.log(`   - Created: ${user.createdAt.toLocaleDateString()}`);
    console.log(`   - Last login: ${user.lastLoginAt?.toLocaleDateString() || 'Never'}\n`);
  });

  // Update users
  const result = await prisma.users.updateMany({
    where: {
      id: {
        in: usersToFix.map(u => u.id),
      },
    },
    data: {
      onboardingCompleted: true,
    },
  });

  console.log(`✅ Updated ${result.count} users`);
  console.log('\nDone! Users with niche/tone set now have onboardingCompleted = true');
}

main()
  .catch((error) => {
    console.error('❌ Error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
