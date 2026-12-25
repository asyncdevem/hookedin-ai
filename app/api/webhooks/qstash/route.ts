import { NextRequest, NextResponse } from 'next/server';
import { verifySignatureAppRouter } from '@upstash/qstash/nextjs';
import { prisma } from '@/lib/prisma';
import { resolveLinkedInCredentials, LinkedInCredentialError } from '@/lib/linkedin-credentials';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// QStash webhook handler for processing scheduled posts
async function handler(req: NextRequest) {
  try {
    const body = await req.json();
    const { scheduledPostId } = body;

    if (!scheduledPostId) {
      return NextResponse.json(
        { error: 'Missing scheduledPostId' },
        { status: 400 }
      );
    }

    console.log(`[QStash] Processing scheduled post: ${scheduledPostId}`);

    // Fetch the scheduled post
    const scheduledPost = await prisma.scheduled_posts.findUnique({
      where: { id: scheduledPostId },
    });

    if (!scheduledPost) {
      console.error(`[QStash] Scheduled post not found: ${scheduledPostId}`);
      return NextResponse.json(
        { error: 'Scheduled post not found' },
        { status: 404 }
      );
    }

    // Check if already posted, paused, or cancelled
    if (scheduledPost.status !== 'pending') {
      console.log(
        `[QStash] Post already processed with status: ${scheduledPost.status}`
      );
      return NextResponse.json({
        success: true,
        message: `Post already ${scheduledPost.status}`,
      });
    }

    // Re-check effective plan and LinkedIn account ownership/active status at publish time
    const { checkMultiAccountScheduling } = await import('@/lib/plan-limits');
    if (scheduledPost.linkedin_account_id) {
      const account = await prisma.linkedin_accounts.findFirst({
        where: {
          id: scheduledPost.linkedin_account_id,
          user_id: scheduledPost.user_id,
          is_active: true,
        },
        select: { id: true },
      });
      if (!account) {
        const message = 'Paused because the LinkedIn account is inactive or no longer connected.';
        await prisma.scheduled_posts.update({
          where: { id: scheduledPostId },
          data: { status: 'paused', error_message: message, updated_at: new Date() },
        });
        return NextResponse.json({ success: false, paused: true, error: message });
      }
    }

    const multiCheck = await checkMultiAccountScheduling(
      scheduledPost.user_id,
      scheduledPost.linkedin_account_id
    );
    if (!multiCheck.allowed) {
      const message =
        multiCheck.error ||
        'Paused because your current plan allows scheduling to your primary LinkedIn account only.';
      await prisma.scheduled_posts.update({
        where: { id: scheduledPostId },
        data: { status: 'paused', error_message: message, updated_at: new Date() },
      });
      return NextResponse.json({ success: false, paused: true, error: message });
    }

    // Use the LinkedIn account the post was scheduled for (falls back to the
    // primary account, then the legacy token on the user row).
    let credentials;
    try {
      credentials = await resolveLinkedInCredentials(scheduledPost.user_id, scheduledPost.linkedin_account_id);
    } catch (error) {
      const message =
        error instanceof LinkedInCredentialError ? error.message : 'Could not load LinkedIn credentials';
      await prisma.scheduled_posts.update({
        where: { id: scheduledPostId },
        data: { status: 'failed', error_message: message },
      });
      // 200 so QStash does not retry a failure that needs the user to act.
      return NextResponse.json({ success: false, error: message });
    }
    const accessToken = credentials.accessToken;

    // Author is the organization page when posting as a page, else the person.
    const authorUrn =
      scheduledPost.post_as_page && scheduledPost.organization_id
        ? scheduledPost.organization_id
        : credentials.personUrn;

    // Prepare media data for LinkedIn upload
    let mediaData = null;
    if (scheduledPost.has_media && scheduledPost.media_url) {
      mediaData = {
        type: (scheduledPost.media_type || 'image') as 'image' | 'video' | 'document' | 'article',
        url: scheduledPost.media_url,
        title: scheduledPost.media_title || undefined,
        description: scheduledPost.media_description || undefined,
      };
    }

    // Build share content with proper media handling (uploads images to LinkedIn)
    const { buildLinkedInShareContent } = await import('@/lib/linkedin-media');
    const shareContent = await buildLinkedInShareContent(
      accessToken,
      authorUrn,
      scheduledPost.post_content,
      mediaData
    );

    // Prepare the post payload
    const postPayload = {
      author: authorUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': shareContent,
      },
      visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
      },
    };

    // Post to LinkedIn
    const linkedinResponse = await fetch(
      'https://api.linkedin.com/v2/ugcPosts',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Restli-Protocol-Version': '2.0.0',
        },
        body: JSON.stringify(postPayload),
      }
    );

    if (!linkedinResponse.ok) {
      const error = await linkedinResponse.text();
      console.error('[QStash] LinkedIn posting failed:', error);

      // Customers see error_message on the dashboard; keep the raw API body in logs only.
      await prisma.scheduled_posts.update({
        where: { id: scheduledPostId },
        data: {
          status: 'failed',
          error_message:
            linkedinResponse.status === 401
              ? 'LinkedIn rejected the session. Reconnect the account in Settings, then retry.'
              : `LinkedIn did not accept the post (error ${linkedinResponse.status}). Edit and retry.`,
        },
      });

      return NextResponse.json(
        { error: 'Failed to post to LinkedIn' },
        { status: 400 }
      );
    }

    const linkedinPost = await linkedinResponse.json();
    const postId = linkedinPost.id;

    // Update scheduled post status
    await prisma.scheduled_posts.update({
      where: { id: scheduledPostId },
      data: {
        status: 'posted',
        linkedin_post_id: postId,
      },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(), // Generate UUID for id
        user_id: scheduledPost.user_id,
        action: 'scheduled_post_published',
        metadata: JSON.stringify({
          scheduledPostId,
          linkedinPostId: postId,
          postAsPage: scheduledPost.post_as_page,
          organizationName: scheduledPost.organization_name,
        }),
      },
    });

    console.log(`[QStash] Successfully posted to LinkedIn: ${postId}`);

    return NextResponse.json({
      success: true,
      linkedinPostId: postId,
    });
  } catch (error) {
    console.error('[QStash] Error processing scheduled post:', error);
    // 500 lets QStash retry transient failures.
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Wrap with QStash signature verification
export const POST = verifySignatureAppRouter(handler);

// Alternative: export without verification for testing
// export const POST = handler;

