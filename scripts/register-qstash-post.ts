import { Client } from '@upstash/qstash';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Initialize Prisma
const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function registerPost() {
  const postId = '9aa0c40e-ccf8-4186-9a10-b5aa6bd17c5c';
  
  // Get the post from database
  const post = await prisma.scheduledPost.findUnique({
    where: { id: postId },
  });

  if (!post) {
    console.error('Post not found');
    process.exit(1);
  }

  console.log('Found post:', {
    id: post.id,
    scheduledFor: post.scheduledFor,
    content: post.postContent.substring(0, 50) + '...',
  });

  // Initialize QStash
  const qstash = new Client({
    token: process.env.QSTASH_TOKEN!,
  });

  const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/qstash`;
  console.log('Webhook URL:', webhookUrl);

  // Schedule with QStash
  try {
    const response = await qstash.publishJSON({
      url: webhookUrl,
      body: {
        scheduledPostId: post.id,
      },
      notBefore: Math.floor(post.scheduledFor.getTime() / 1000),
      retries: 3,
    });

    console.log('✅ Successfully registered with QStash!');
    console.log('Message ID:', response.messageId);

    // Update database with QStash message ID
    await prisma.scheduledPost.update({
      where: { id: postId },
      data: {
        qstashMessageId: response.messageId,
      },
    });

    console.log('✅ Updated database with QStash message ID');
    console.log('\nPost will be processed at:', post.scheduledFor.toLocaleString());
  } catch (error: any) {
    console.error('❌ Failed to register with QStash:', error);
    console.error('Error details:', error.message);
    process.exit(1);
  }

  await prisma.$disconnect();
}

registerPost();
