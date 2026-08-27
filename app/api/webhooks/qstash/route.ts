import { NextRequest, NextResponse } from 'next/server';
import { verifySignatureAppRouter } from '@upstash/qstash/nextjs';
import { prisma } from '@/lib/prisma';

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
      include: {
        user: {
          select: {
            id: true,
            linkedinAccessToken: true,
            linkedinRefreshToken: true,
            linkedinTokenExpiry: true,
          },
        },
      },
    });

    if (!scheduledPost) {
      console.error(`[QStash] Scheduled post not found: ${scheduledPostId}`);
      return NextResponse.json(
        { error: 'Scheduled post not found' },
        { status: 404 }
      );
    }

    // Check if already posted or cancelled
    if (scheduledPost.status !== 'pending') {
      console.log(
        `[QStash] Post already processed with status: ${scheduledPost.status}`
      );
      return NextResponse.json({
        success: true,
        message: `Post already ${scheduledPost.status}`,
      });
    }

    // Check if user has LinkedIn access token
    if (!scheduledPost.user.linkedinAccessToken) {
      await prisma.scheduled_posts.update({
        where: { id: scheduledPostId },
        data: {
          status: 'failed',
          errorMessage: 'LinkedIn not connected',
        },
      });
      return NextResponse.json(
        { error: 'LinkedIn not connected' },
        { status: 400 }
      );
    }

    // Check if token needs refresh
    let accessToken = scheduledPost.user.linkedinAccessToken;
    const tokenExpiry = scheduledPost.user.linkedinTokenExpiry;

    if (tokenExpiry && new Date(tokenExpiry) < new Date()) {
      console.log('[QStash] Access token expired, refreshing...');

      if (!scheduledPost.user.linkedinRefreshToken) {
        await prisma.scheduled_posts.update({
          where: { id: scheduledPostId },
          data: {
            status: 'failed',
            errorMessage: 'LinkedIn token expired and no refresh token available',
          },
        });
        return NextResponse.json(
          { error: 'Token refresh failed' },
          { status: 400 }
        );
      }

      // Refresh the token
      const refreshResponse = await fetch(
        'https://www.linkedin.com/oauth/v2/accessToken',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: scheduledPost.user.linkedinRefreshToken,
            client_id: process.env.LINKEDIN_CLIENT_ID!,
            client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
          }),
        }
      );

      if (!refreshResponse.ok) {
        const error = await refreshResponse.text();
        console.error('[QStash] Token refresh failed:', error);
        await prisma.scheduled_posts.update({
          where: { id: scheduledPostId },
          data: {
            status: 'failed',
            errorMessage: 'Failed to refresh LinkedIn token',
          },
        });
        return NextResponse.json(
          { error: 'Token refresh failed' },
          { status: 400 }
        );
      }

      const tokenData = await refreshResponse.json();
      accessToken = tokenData.access_token;

      // Update user's tokens
      await prisma.users.update({
        where: { id: scheduledPost.userId },
        data: {
          linkedinAccessToken: tokenData.access_token,
          linkedinRefreshToken: tokenData.refresh_token || scheduledPost.user.linkedinRefreshToken,
          linkedinTokenExpiry: new Date(Date.now() + tokenData.expires_in * 1000),
        },
      });
    }

    // Determine author URN (personal profile or organization)
    let authorUrn: string;
    if (scheduledPost.postAsPage && scheduledPost.organizationId) {
      authorUrn = scheduledPost.organizationId;
    } else {
      // Get user's LinkedIn URN
      const profileResponse = await fetch('https://api.linkedin.com/v2/me', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'X-Restli-Protocol-Version': '2.0.0',
        },
      });

      if (!profileResponse.ok) {
        const error = await profileResponse.text();
        console.error('[QStash] Failed to get LinkedIn profile:', error);
        await prisma.scheduled_posts.update({
          where: { id: scheduledPostId },
          data: {
            status: 'failed',
            errorMessage: 'Failed to get LinkedIn profile',
          },
        });
        return NextResponse.json(
          { error: 'Failed to get LinkedIn profile' },
          { status: 400 }
        );
      }

      const profile = await profileResponse.json();
      authorUrn = `urn:li:person:${profile.id}`;
    }

    // Prepare the post payload
    const postPayload: any = {
      author: authorUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: {
            text: scheduledPost.postContent,
          },
          shareMediaCategory: scheduledPost.hasMedia ? 'IMAGE' : 'NONE',
        },
      },
      visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
      },
    };

    // Add media if present
    if (scheduledPost.hasMedia && scheduledPost.mediaUrl) {
      postPayload.specificContent['com.linkedin.ugc.ShareContent'].media = [
        {
          status: 'READY',
          originalUrl: scheduledPost.mediaUrl,
          title: {
            text: scheduledPost.mediaTitle || '',
          },
          description: {
            text: scheduledPost.mediaDescription || '',
          },
        },
      ];
    }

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

      await prisma.scheduled_posts.update({
        where: { id: scheduledPostId },
        data: {
          status: 'failed',
          errorMessage: `LinkedIn API error: ${error}`,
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
    await prisma.scheduledPost.update({
      where: { id: scheduledPostId },
      data: {
        status: 'posted',
        linkedinPostId: postId,
      },
    });

    // Log activity
    await prisma.activityLog.create({
      data: {
        userId: scheduledPost.userId,
        action: 'scheduled_post_published',
        metadata: JSON.stringify({
          scheduledPostId,
          linkedinPostId: postId,
          postAsPage: scheduledPost.postAsPage,
          organizationName: scheduledPost.organizationName,
        }),
      },
    });

    console.log(`[QStash] Successfully posted to LinkedIn: ${postId}`);

    return NextResponse.json({
      success: true,
      linkedinPostId: postId,
    });
  } catch (error: any) {
    console.error('[QStash] Error processing scheduled post:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

// Wrap with QStash signature verification
export const POST = verifySignatureAppRouter(handler);

// Alternative: export without verification for testing
// export const POST = handler;
