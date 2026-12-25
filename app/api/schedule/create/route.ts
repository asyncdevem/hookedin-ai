import { NextRequest, NextResponse } from 'next/server';
import { Client } from '@upstash/qstash';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { convertLocalToUTC } from '@/lib/timezone';
import {
  checkMultiAccountScheduling,
  reserveScheduledPostSlot,
  refundScheduledPostSlot,
  planLimitResponse,
} from '@/lib/plan-limits';
import crypto from 'crypto';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    if (payload?.userId) return payload.userId;
  }
  const cookieToken = req.cookies.get('auth-token')?.value;
  if (cookieToken) {
    const payload = verifyToken(cookieToken);
    if (payload?.userId) return payload.userId;
  }
  return null;
}

export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let slotReserved = false;

  try {
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        linkedin_access_token: true,
        timezone: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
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

    if (!postContent || !scheduledFor) {
      return NextResponse.json(
        { error: 'Missing required fields: postContent and scheduledFor' },
        { status: 400 }
      );
    }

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
    } catch {
      return NextResponse.json(
        { error: 'Invalid datetime or timezone. Use local ISO format: YYYY-MM-DDTHH:MM[:SS]' },
        { status: 400 }
      );
    }

    if (scheduledDate <= new Date()) {
      return NextResponse.json(
        { error: 'Scheduled time must be in the future' },
        { status: 400 }
      );
    }

    // Resolve target LinkedIn account and verify ownership & active status
    let resolvedAccountId: string | null = linkedInAccountId || null;
    if (resolvedAccountId) {
      const targetAccount = await prisma.linkedin_accounts.findFirst({
        where: { id: resolvedAccountId, user_id: userId, is_active: true },
        select: { id: true },
      });
      if (!targetAccount) {
        return NextResponse.json(
          { error: 'Selected LinkedIn account is not active or not found.' },
          { status: 404 }
        );
      }
    } else {
      const primaryAccount = await prisma.linkedin_accounts.findFirst({
        where: { user_id: userId, is_active: true },
        orderBy: [{ is_primary: 'desc' }, { created_at: 'asc' }],
        select: { id: true },
      });
      if (primaryAccount) {
        resolvedAccountId = primaryAccount.id;
      } else if (!user.linkedin_access_token) {
        return NextResponse.json(
          { error: 'LinkedIn account not connected' },
          { status: 400 }
        );
      }
    }

    // Enforce multi-account scheduling limit (Free = single primary account only)
    const multiCheck = await checkMultiAccountScheduling(userId, resolvedAccountId);
    if (!multiCheck.allowed) {
      return planLimitResponse({
        error: multiCheck.error || 'Multi-account scheduling requires Pro or Business.',
        limit: multiCheck.limit ?? 1,
        used: multiCheck.used ?? 1,
        upgradeTo: multiCheck.upgradeTo ?? 'pro',
      });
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

    // Atomically reserve 1 monthly UTC scheduled post slot
    const reservation = await reserveScheduledPostSlot(userId, 1);
    if (!reservation.allowed) {
      return planLimitResponse({
        error: reservation.error || 'Monthly scheduled posts limit reached.',
        limit: reservation.limit,
        used: reservation.used,
        upgradeTo: reservation.upgradeTo,
      });
    }
    slotReserved = true;

    const scheduledPost = await prisma.scheduled_posts.create({
      data: {
        id: crypto.randomUUID(),
        user_id: userId,
        linkedin_account_id: resolvedAccountId,
        post_content: postContent,
        scheduled_for: scheduledDate,
        post_as_page: false,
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

    const qstash = new Client({
      token: process.env.QSTASH_TOKEN!,
    });

    const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/qstash`;

    try {
      const qstashResponse = await qstash.publishJSON({
        url: webhookUrl,
        body: { scheduledPostId: scheduledPost.id },
        notBefore: Math.floor(scheduledDate.getTime() / 1000),
        retries: 3,
      });

      await prisma.scheduled_posts.update({
        where: { id: scheduledPost.id },
        data: { qstash_message_id: qstashResponse.messageId },
      });

      await prisma.activity_logs.create({
        data: {
          id: crypto.randomUUID(),
          user_id: userId,
          action: 'scheduled_post_created',
          metadata: JSON.stringify({
            scheduledPostId: scheduledPost.id,
            scheduledFor: scheduledDate.toISOString(),
            linkedInAccountId: resolvedAccountId,
            qstashMessageId: qstashResponse.messageId,
            scheduledUsed: reservation.used,
            scheduledLimit: reservation.limit,
          }),
        },
      });

      return NextResponse.json({
        success: true,
        scheduledPost: {
          id: scheduledPost.id,
          scheduledFor: scheduledPost.scheduled_for,
          status: scheduledPost.status,
          qstashMessageId: qstashResponse.messageId,
        },
        usage: {
          used: reservation.used,
          limit: reservation.limit,
          resetAt: reservation.resetAt.toISOString(),
        },
      });
    } catch (qstashError: unknown) {
      await prisma.scheduled_posts.delete({ where: { id: scheduledPost.id } }).catch(() => {});
      await refundScheduledPostSlot(userId, 1);
      slotReserved = false;

      const msg = qstashError instanceof Error ? qstashError.message : 'QStash scheduling failed';
      console.error('[QStash] Failed to schedule post:', qstashError);
      return NextResponse.json(
        { error: 'Failed to schedule post with QStash', details: msg },
        { status: 500 }
      );
    }
  } catch (error: unknown) {
    if (slotReserved) {
      await refundScheduledPostSlot(userId, 1).catch(() => {});
    }
    console.error('[Schedule] Error creating scheduled post:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
