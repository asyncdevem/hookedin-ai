import { NextRequest, NextResponse } from 'next/server';
import { Client } from '@upstash/qstash';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

// DELETE - Cancel/delete a scheduled post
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

    // Check if post exists and belongs to user
    const post = await prisma.scheduled_posts.findUnique({
      where: { id: postId },
      select: {
        user_id: true,
        status: true,
        qstash_message_id: true,
      },
    });

    if (!post) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    if (post.user_id !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Allow deleting any scheduled post (pending, failed, or posted)
    // Note: Deleting a posted post only removes it from our database,
    // the LinkedIn post itself will remain on LinkedIn

    // If there's a QStash message ID, we can't cancel it (messages are fire-and-forget)
    // But we delete from our database which prevents the webhook from processing it
    if (post.qstash_message_id) {
      console.log(`[Schedule] Cannot cancel QStash message ${post.qstash_message_id}, but removing from database will prevent processing`);
    }

    // Delete the scheduled post
    await prisma.scheduled_posts.delete({
      where: { id: postId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting scheduled post:', error);
    return NextResponse.json(
      { error: 'Failed to delete scheduled post' },
      { status: 500 }
    );
  }
}

// PATCH - Update a scheduled post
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
      hasMedia,
      mediaType,
      mediaUrl,
      mediaTitle,
      mediaDescription,
    } = body;

    if (!postContent && !scheduledFor && hasMedia === undefined) {
      return NextResponse.json(
        { error: 'No fields to update' },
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

    // Check if post exists and belongs to user
    const post = await prisma.scheduled_posts.findUnique({
      where: { id: postId },
      select: {
        user_id: true,
        status: true,
        qstash_message_id: true,
      },
    });

    if (!post) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    if (post.user_id !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Only allow editing pending or failed posts
    if (post.status !== 'pending' && post.status !== 'failed') {
      return NextResponse.json(
        { error: 'Can only edit pending or failed posts' },
        { status: 400 }
      );
    }

    // If scheduledFor is being changed, we need to delete the old message and create a new one
    // Note: QStash messages with notBefore cannot be cancelled, so we rely on DB status check in webhook
    let newQStashMessageId = post.qstash_message_id;
    
    if (scheduledFor) {
      try {
        const qstashToken = process.env.QSTASH_TOKEN;
        const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/qstash`;
        
        if (qstashToken) {
          // Initialize QStash client
          const qstash = new Client({ token: qstashToken });

          // Create new scheduled message
          const scheduleDate = new Date(scheduledFor);
          const notBefore = Math.floor(scheduleDate.getTime() / 1000);

          const qstashResponse = await qstash.publishJSON({
            url: webhookUrl,
            body: { scheduledPostId: postId },
            notBefore,
            retries: 3,
          });

          newQStashMessageId = qstashResponse.messageId;
          console.log(`[Schedule] Created new QStash message: ${newQStashMessageId}`);
        }
      } catch (error) {
        console.error('Failed to reschedule in QStash:', error);
        // Continue with DB update even if QStash fails
      }
    }

    // Update the post
    const updateData: any = {
      updated_at: new Date(),
    };

    if (postContent) {
      updateData.post_content = postContent;
    }

    if (scheduledFor) {
      updateData.scheduled_for = new Date(scheduledFor);
      updateData.qstash_message_id = newQStashMessageId;
    }

    // Update media fields
    if (hasMedia !== undefined) {
      updateData.has_media = hasMedia;
    }
    if (mediaType !== undefined) {
      updateData.media_type = mediaType;
    }
    if (mediaUrl !== undefined) {
      updateData.media_url = mediaUrl;
    }
    if (mediaTitle !== undefined) {
      updateData.media_title = mediaTitle;
    }
    if (mediaDescription !== undefined) {
      updateData.media_description = mediaDescription;
    }

    // If updating a failed post, reset status to pending and clear error
    if (post.status === 'failed') {
      updateData.status = 'pending';
      updateData.error_message = null;
    }

    const updatedPost = await prisma.scheduled_posts.update({
      where: { id: postId },
      data: updateData,
    });

    // Transform to camelCase
    return NextResponse.json({
      id: updatedPost.id,
      userId: updatedPost.user_id,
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
    return NextResponse.json(
      { error: 'Failed to update scheduled post' },
      { status: 500 }
    );
  }
}
