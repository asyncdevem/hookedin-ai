import { NextRequest, NextResponse } from 'next/server';
import { Client } from '@upstash/qstash';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { canAccessFeature } from '@/lib/subscription';
import crypto from 'crypto';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// Timezone offset map (hours from UTC) - Same as MCP
const TIMEZONE_OFFSETS: Record<string, number> = {
  'UTC': 0,
  'America/New_York': -5,
  'America/Chicago': -6,
  'America/Denver': -7,
  'America/Los_Angeles': -8,
  'America/Toronto': -5,
  'America/Vancouver': -8,
  'Europe/London': 0,
  'Europe/Paris': 1,
  'Europe/Berlin': 1,
  'Europe/Madrid': 1,
  'Europe/Rome': 1,
  'Europe/Amsterdam': 1,
  'Europe/Stockholm': 1,
  'Europe/Warsaw': 1,
  'Europe/Moscow': 3,
  'Asia/Dubai': 4,
  'Asia/Karachi': 5,
  'Asia/Kolkata': 5.5,
  'Asia/Dhaka': 6,
  'Asia/Bangkok': 7,
  'Asia/Singapore': 8,
  'Asia/Jakarta': 7,
  'Asia/Shanghai': 8,
  'Asia/Hong_Kong': 8,
  'Asia/Tokyo': 9,
  'Asia/Seoul': 9,
  'Asia/Manila': 8,
  'Australia/Sydney': 10,
  'Australia/Melbourne': 10,
  'Australia/Brisbane': 10,
  'Australia/Perth': 8,
  'Pacific/Auckland': 12,
};

/**
 * Convert local time to UTC
 * FIXED: Proper timezone offset handling
 */
function convertLocalToUTC(dateTimeStr: string, timezone: string): Date {
  const offset = TIMEZONE_OFFSETS[timezone] || 0;
  
  // Parse: "2026-08-30T14:40:00"
  const parts = dateTimeStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!parts) {
    throw new Error('Invalid datetime format');
  }
  
  const [, year, month, day, hour, minute, second] = parts.map(Number);
  
  // TIMEZONE LOGIC:
  // If user is in UTC+5 (Asia/Karachi) and wants 14:40 local time:
  // UTC time = 14:40 - 5 = 09:40 UTC
  // If user is in UTC-5 (America/New_York) and wants 14:40 local time:
  // UTC time = 14:40 + 5 = 19:40 UTC
  //
  // Formula: UTC_hour = local_hour - timezone_offset
  return new Date(Date.UTC(year, month - 1, day, hour - offset, minute, second));
}

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Get user details for subscription check
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        subscription_tier: true,
        subscription_status: true,
        subscription_ends_at: true,
        linkedin_access_token: true,
        timezone: true, // Add timezone
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if user has scheduling access
    const hasSchedulingAccess = canAccessFeature(
      'schedule',
      user.subscription_tier,
      user.subscription_status,
      user.subscription_ends_at
    );

    if (!hasSchedulingAccess) {
      return NextResponse.json(
        {
          error: 'Scheduling is not available on your plan',
          upgradeRequired: true,
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      postContent,
      scheduledFor,
      postAsPage = false,
      organizationId,
      organizationName,
      linkedInAccountId,
      hasMedia = false,
      mediaType,
      mediaUrl,
      mediaTitle,
      mediaDescription,
      mediaThumbnail,
    } = body;

    // Validate required fields
    if (!postContent || !scheduledFor) {
      return NextResponse.json(
        { error: 'Missing required fields: postContent and scheduledFor' },
        { status: 400 }
      );
    }

    // Validate media: if hasMedia is true, mediaUrl must be present
    if (hasMedia && !mediaUrl) {
      return NextResponse.json(
        { error: 'Media URL is required when hasMedia is true' },
        { status: 400 }
      );
    }

    // Convert local time to UTC using user's timezone
    const userTimezone = user.timezone || 'UTC';
    let scheduledDate: Date;
    
    try {
      scheduledDate = convertLocalToUTC(scheduledFor, userTimezone);
    } catch (error) {
      return NextResponse.json(
        { error: 'Invalid datetime format. Use ISO format: YYYY-MM-DDTHH:MM:SS' },
        { status: 400 }
      );
    }

    // Validate scheduled time is in the future
    if (scheduledDate <= new Date()) {
      return NextResponse.json(
        { error: 'Scheduled time must be in the future' },
        { status: 400 }
      );
    }

    // Check if user has LinkedIn connected
    if (!user.linkedin_access_token) {
      return NextResponse.json(
        { error: 'LinkedIn account not connected' },
        { status: 400 }
      );
    }

    // If posting as organization, verify user has access
    if (postAsPage && organizationId) {
      const hasOrgAccess = await prisma.linkedin_organizations.findFirst({
        where: {
          user_id: userId,
          organization_id: organizationId,
          is_active: true,
        },
      });

      if (!hasOrgAccess) {
        return NextResponse.json(
          { error: 'You do not have access to this organization' },
          { status: 403 }
        );
      }
    }

    // Create scheduled post in database
    const scheduledPost = await prisma.scheduled_posts.create({
      data: {
        id: crypto.randomUUID(), // Generate UUID for id
        user_id: userId,
        linkedin_account_id: linkedInAccountId || null,
        post_content: postContent,
        scheduled_for: scheduledDate,
        post_as_page: false, // Personal only
        organization_id: null,
        organization_name: null,
        has_media: hasMedia || false,
        media_type: mediaType || null,
        media_url: mediaUrl || null,
        media_title: mediaTitle || null,
        media_description: mediaDescription || null,
        media_thumbnail: mediaThumbnail || null,
        status: 'pending',
        updated_at: new Date(),
      },
    });

    // Initialize QStash client
    const qstash = new Client({
      token: process.env.QSTASH_TOKEN!,
    });

    // Get the webhook URL
    const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/qstash`;

    try {
      // Schedule the post with QStash using publishJSON with notBefore
      // This creates a one-time message that will be delivered at the scheduled time
      const qstashResponse = await qstash.publishJSON({
        url: webhookUrl,
        body: {
          scheduledPostId: scheduledPost.id,
        },
        notBefore: Math.floor(scheduledDate.getTime() / 1000), // Unix timestamp in seconds
        retries: 3, // Retry up to 3 times on failure
      });

      // Update scheduled post with QStash message ID
      await prisma.scheduled_posts.update({
        where: { id: scheduledPost.id },
        data: {
          qstash_message_id: qstashResponse.messageId,
        },
      });

      // Log activity
      await prisma.activity_logs.create({
        data: {
          id: crypto.randomUUID(), // Generate UUID for id
          user_id: userId,
          action: 'scheduled_post_created',
          metadata: JSON.stringify({
            scheduledPostId: scheduledPost.id,
            scheduledFor: scheduledDate.toISOString(),
            postAsPage,
            organizationName,
            qstashMessageId: qstashResponse.messageId,
          }),
        },
      });

      console.log(`[Schedule] Created scheduled post: ${scheduledPost.id}`);
      console.log(`[QStash] Message ID: ${qstashResponse.messageId}`);

      return NextResponse.json({
        success: true,
        scheduledPost: {
          id: scheduledPost.id,
          scheduledFor: scheduledPost.scheduled_for,
          status: scheduledPost.status,
          qstashMessageId: qstashResponse.messageId,
        },
      });
    } catch (qstashError: any) {
      // If QStash scheduling fails, delete the database record
      await prisma.scheduled_posts.delete({
        where: { id: scheduledPost.id },
      });

      console.error('[QStash] Failed to schedule post:', qstashError);

      return NextResponse.json(
        {
          error: 'Failed to schedule post with QStash',
          details: qstashError.message,
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error('[Schedule] Error creating scheduled post:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

