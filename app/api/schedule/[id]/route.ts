import { NextRequest, NextResponse } from 'next/server';
import { Client } from '@upstash/qstash';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

// GET - Get single scheduled post
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = params;

    const scheduledPost = await prisma.scheduled_posts.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!scheduledPost) {
      return NextResponse.json(
        { error: 'Scheduled post not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      scheduledPost,
    });
  } catch (error: any) {
    console.error('[Schedule Get] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH - Update scheduled post
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = params;

    // Check if post exists and belongs to user
    const existingPost = await prisma.scheduled_posts.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!existingPost) {
      return NextResponse.json(
        { error: 'Scheduled post not found' },
        { status: 404 }
      );
    }

    // Can only update pending posts
    if (existingPost.status !== 'pending') {
      return NextResponse.json(
        { error: 'Can only update pending posts' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { postContent, scheduledFor, postAsPage, organizationId, organizationName } = body;

    // If changing scheduled time, we need to cancel old QStash message and create new one
    let qstashMessageId = existingPost.qstashMessageId;

    if (scheduledFor && scheduledFor !== existingPost.scheduledFor.toISOString()) {
      const newScheduledDate = new Date(scheduledFor);

      if (newScheduledDate <= new Date()) {
        return NextResponse.json(
          { error: 'Scheduled time must be in the future' },
          { status: 400 }
        );
      }

      // Cancel old QStash message if exists
      if (existingPost.qstashMessageId) {
        try {
          const qstash = new Client({
            token: process.env.QSTASH_TOKEN!,
          });

          await qstash.messages.delete(existingPost.qstashMessageId);
          console.log(`[Schedule Update] Cancelled old QStash message: ${existingPost.qstashMessageId}`);
        } catch (error) {
          console.error('[Schedule Update] Failed to cancel old QStash message:', error);
        }
      }

      // Schedule new QStash message
      const qstash = new Client({
        token: process.env.QSTASH_TOKEN!,
      });

      const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/qstash`;

      const qstashResponse = await qstash.publishJSON({
        url: webhookUrl,
        body: {
          scheduledPostId: id,
        },
        notBefore: Math.floor(newScheduledDate.getTime() / 1000),
        retries: 3,
      });

      qstashMessageId = qstashResponse.messageId;
    }

    // Update the post
    const updatedPost = await prisma.scheduled_posts.update({
      where: { id },
      data: {
        postContent: postContent || existingPost.postContent,
        scheduledFor: scheduledFor ? new Date(scheduledFor) : existingPost.scheduledFor,
        postAsPage: postAsPage !== undefined ? postAsPage : existingPost.postAsPage,
        organizationId: organizationId !== undefined ? organizationId : existingPost.organizationId,
        organizationName: organizationName !== undefined ? organizationName : existingPost.organizationName,
        qstashMessageId,
      },
    });

    // Log activity
    await prisma.activityLog.create({
      data: {
        userId,
        action: 'scheduled_post_updated',
        metadata: JSON.stringify({
          scheduledPostId: id,
          changes: body,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      scheduledPost: updatedPost,
    });
  } catch (error: any) {
    console.error('[Schedule Update] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE - Delete/Cancel scheduled post
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = params;

    // Check if post exists and belongs to user
    const existingPost = await prisma.scheduled_posts.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!existingPost) {
      return NextResponse.json(
        { error: 'Scheduled post not found' },
        { status: 404 }
      );
    }

    // Can only delete pending posts
    if (existingPost.status !== 'pending') {
      return NextResponse.json(
        { error: 'Can only delete pending posts' },
        { status: 400 }
      );
    }

    // Cancel QStash message if exists
    if (existingPost.qstashMessageId) {
      try {
        const qstash = new Client({
          token: process.env.QSTASH_TOKEN!,
        });

        await qstash.messages.delete(existingPost.qstashMessageId);
        console.log(`[Schedule Delete] Cancelled QStash message: ${existingPost.qstashMessageId}`);
      } catch (error) {
        console.error('[Schedule Delete] Failed to cancel QStash message:', error);
        // Continue with deletion even if QStash cancellation fails
      }
    }

    // Delete the post from database
    await prisma.scheduled_posts.delete({
      where: { id },
    });

    // Log activity
    await prisma.activityLog.create({
      data: {
        userId,
        action: 'scheduled_post_deleted',
        metadata: JSON.stringify({
          scheduledPostId: id,
          scheduledFor: existingPost.scheduledFor,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Scheduled post deleted successfully',
    });
  } catch (error: any) {
    console.error('[Schedule Delete] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
