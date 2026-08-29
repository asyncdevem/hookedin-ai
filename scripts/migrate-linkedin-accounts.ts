/**
 * Migration Script: Move LinkedIn data from users table to linkedin_accounts table
 * 
 * This script migrates existing LinkedIn authentication data from the users table
 * to the new linkedin_accounts table for multi-account support.
 * 
 * Usage: npx tsx scripts/migrate-linkedin-accounts.ts
 */

import { PrismaClient } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

const prisma = new PrismaClient();

async function migrateLinkedInAccounts() {
  console.log('🚀 Starting LinkedIn accounts migration...\n');

  try {
    // Find all users with LinkedIn connected
    const usersWithLinkedIn = await prisma.users.findMany({
      where: {
        linkedin_id: {
          not: null
        }
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        linkedin_id: true,
        linkedin_access_token: true,
        linkedin_refresh_token: true,
        linkedin_token_expiry: true,
      }
    });

    console.log(`📊 Found ${usersWithLinkedIn.length} users with LinkedIn accounts\n`);

    if (usersWithLinkedIn.length === 0) {
      console.log('✅ No users to migrate. Exiting.');
      return;
    }

    let migrated = 0;
    let skipped = 0;
    let errors = 0;

    for (const user of usersWithLinkedIn) {
      try {
        // Check if account already exists in linkedin_accounts
        const existingAccount = await prisma.$queryRaw<any[]>`
          SELECT id FROM linkedin_accounts 
          WHERE user_id = ${user.id} AND linkedin_id = ${user.linkedin_id}
          LIMIT 1
        `;

        if (existingAccount.length > 0) {
          console.log(`⏭️  Skipping user ${user.email} - account already migrated`);
          skipped++;
          continue;
        }

        // Create new linkedin_accounts entry
        const accountId = uuidv4();
        await prisma.$executeRaw`
          INSERT INTO linkedin_accounts (
            id, user_id, linkedin_id, name, email, avatar,
            access_token, refresh_token, token_expiry,
            is_primary, is_active, account_type, created_at, updated_at
          ) VALUES (
            ${accountId},
            ${user.id},
            ${user.linkedin_id},
            ${user.name || 'LinkedIn User'},
            ${user.email},
            ${user.avatar},
            ${user.linkedin_access_token || ''},
            ${user.linkedin_refresh_token},
            ${user.linkedin_token_expiry},
            true,
            true,
            'personal',
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
          )
        `;

        console.log(`✅ Migrated account for user: ${user.email}`);
        migrated++;

      } catch (error: any) {
        console.error(`❌ Error migrating user ${user.email}:`, error.message);
        errors++;
      }
    }

    console.log('\n📈 Migration Summary:');
    console.log(`   ✅ Migrated: ${migrated}`);
    console.log(`   ⏭️  Skipped: ${skipped}`);
    console.log(`   ❌ Errors: ${errors}`);
    console.log('\n🎉 Migration completed!');

  } catch (error) {
    console.error('💥 Migration failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run migration
migrateLinkedInAccounts()
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
