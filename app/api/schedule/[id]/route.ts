import { NextRequest, NextResponse } from 'next/server';
import { Client } from '@upstash/qstash';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { refundScheduledPostSlot, checkMultiAccountScheduling, planLimitResponse } from '@/lib/plan-limits';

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

// DELETE - Cancel/delete a scheduled post. Refunds monthly slot if pending and before publish time.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id: postId } = await params;

    const post = await prisma.scheduled_posts.findUnique({
      where: { id: postId },
      select: {
        user_id: true,
        status: true,
        scheduled_for: true,
        qstash_message_id: true,
      },
    });

    if (!post) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    if (post.user_id !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (post.qstash_message_id && process.env.QSTASH_TOKEN) {
      try {
        const qstash = new Client({ token: process.env.QSTASH_TOKEN });
        await qstash.messages.delete(post.qstash_message_id);
      } catch {
        // Non-fatal: deleting from DB prevents webhook execution
      }
    }

    await prisma.scheduled_posts.delete({ where: { id: postId } });

    const shouldRefund =
      post.status === 'pending' && new Date(post.scheduled_for).getTime() > Date.now();
    if (shouldRefund) {
      await refundScheduledPostSlot(userId, 1);
    }

    return NextResponse.json({ success: true, refunded: shouldRefund });
  } catch (error) {
    console.error('Error deleting scheduled post:', error);
    return NextResponse.json({ error: 'Failed to delete scheduled post' }, { status: 500 });
  }
}

// PATCH - Update/reschedule/cancel a scheduled post (rescheduling does not consume an extra slot).
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id: postId } = await params;
    const body = await req.json();
    const {
      postContent,
      scheduledFor,
      status,
      linkedInAccountId,
      hasMedia,
      mediaType,
      mediaUrl,
      mediaTitle,
      mediaDescription,
    } = body;

    if (!postContent && !scheduledFor && !status && linkedInAccountId === undefined && hasMedia === undefined) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    if (hasMedia && !mediaUrl) {
      return NextResponse.json(
        { error: 'Media URL is required when hasMedia is true' },
        { status: 400 }
      );
    }

    const post = await prisma.scheduled_posts.findUnique({
      where: { id: postId },
      select: {
        user_id: true,
        status: true,
        scheduled_for: true,
        linkedin_account_id: true,
        qstash_message_id: true,
      },
    });

    if (!post) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    if (post.user_id !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (post.status !== 'pending' && post.status !== 'failed' && post.status !== 'paused') {
      return NextResponse.json(
        { error: 'Can only edit pending, paused, or failed posts' },
        { status: 400 }
      );
    }

    // If changing target LinkedIn account, enforce ownership and multi-account rule
    if (linkedInAccountId !== undefined && linkedInAccountId !== null) {
      const targetAccount = await prisma.linkedin_accounts.findFirst({
        where: { id: linkedInAccountId, user_id: userId, is_active: true },
        select: { id: true },
      });
      if (!targetAccount) {
        return NextResponse.json(
          { error: 'Selected LinkedIn account is not active or not found.' },
          { status: 404 }
        );
      }
      const multiCheck = await checkMultiAccountScheduling(userId, linkedInAccountId);
      if (!multiCheck.allowed) {
        return planLimitResponse({
          error: multiCheck.error || 'Multi-account scheduling requires Pro or Business.',
          limit: multiCheck.limit ?? 1,
          used: multiCheck.used ?? 1,
          upgradeTo: multiCheck.upgradeTo ?? 'pro',
        });
      }
    }

    // Handle explicit cancellation with refund if before publish time
    if (status === 'cancelled') {
      if (post.qstash_message_id && process.env.QSTASH_TOKEN) {
        try {
          const qstash = new Client({ token: process.env.QSTASH_TOKEN });
          await qstash.messages.delete(post.qstash_message_id);
        } catch {
          // Non-fatal
        }
      }
      const cancelledPost = await prisma.scheduled_posts.update({
        where: { id: postId },
        data: { status: 'cancelled', updated_at: new Date() },
      });
      const shouldRefund =
        post.status === 'pending' && new Date(post.scheduled_for).getTime() > Date.now();
      if (shouldRefund) {
        await refundScheduledPostSlot(userId, 1);
      }
      return NextResponse.json({
        id: cancelledPost.id,
        status: cancelledPost.status,
        refunded: shouldRefund,
      });
    }

    let newQStashMessageId = post.qstash_message_id;
    if (scheduledFor) {
      const scheduleDate = new Date(scheduledFor);
      if (Number.isNaN(scheduleDate.getTime()) || scheduleDate <= new Date()) {
        return NextResponse.json(
          { error: 'Scheduled time must be a valid future date' },
          { status: 400 }
        );
      }
      try {
        const qstashToken = process.env.QSTASH_TOKEN;
        const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/qstash`;

        if (qstashToken) {
          const qstash = new Client({ token: qstashToken });
          if (post.qstash_message_id) {
            await qstash.messages.delete(post.qstash_message_id).catch(() => {});
          }
          const notBefore = Math.floor(scheduleDate.getTime() / 1000);
          const qstashResponse = await qstash.publishJSON({
            url: webhookUrl,
            body: { scheduledPostId: postId },
            notBefore,
            retries: 3,
          });
          newQStashMessageId = qstashResponse.messageId;
        }
      } catch (error) {
        console.error('Failed to reschedule in QStash:', error);
      }
    }

    const updateData: Record<string, unknown> = {
      updated_at: new Date(),
    };

    if (postContent) updateData.post_content = postContent;
    if (linkedInAccountId !== undefined) updateData.linkedin_account_id = linkedInAccountId;
    if (scheduledFor) {
      updateData.scheduled_for = new Date(scheduledFor);
      updateData.qstash_message_id = newQStashMessageId;
    }
    if (hasMedia !== undefined) updateData.has_media = hasMedia;
    if (mediaType !== undefined) updateData.media_type = mediaType;
    if (mediaUrl !== undefined) updateData.media_url = mediaUrl;
    if (mediaTitle !== undefined) updateData.media_title = mediaTitle;
    if (mediaDescription !== undefined) updateData.media_description = mediaDescription;

    if (post.status === 'failed' || post.status === 'paused') {
      updateData.status = 'pending';
      updateData.error_message = null;
    }

    const updatedPost = await prisma.scheduled_posts.update({
      where: { id: postId },
      data: updateData,
    });

    return NextResponse.json({
      id: updatedPost.id,
      userId: updatedPost.user_id,
      linkedInAccountId: updatedPost.linkedin_account_id,
      postContent: updatedPost.post_content,
      scheduledFor: updatedPost.scheduled_for,
      status: updatedPost.status,
      linkedinPostId: updatedPost.linkedin_post_id,
      errorMessage: updatedPost.error_message,
      createdAt: updatedPost.created_at,
      updatedAt: updatedPost.updated_at,
      postAsPage: updatedPost.post_as_page,
      organizationId: updatedPost.organization_id,
      organizationName: updatedPost.organization_name,
      hasMedia: updatedPost.has_media,
    });
  } catch (error) {
    console.error('Error updating scheduled post:', error);
    return NextResponse.json({ error: 'Failed to update scheduled post' }, { status: 500 });
  }
}
