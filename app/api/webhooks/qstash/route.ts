import { NextRequest, NextResponse } from 'next/server';
import { verifySignatureAppRouter } from '@upstash/qstash/nextjs';
import { prisma } from '@/lib/prisma';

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
      include: {
        users: {
          select: {
            id: true,
            linkedin_access_token: true,
            linkedin_refresh_token: true,
            linkedin_token_expiry: true,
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
    if (!scheduledPost.users.linkedin_access_token) {
      await prisma.scheduled_posts.update({
        where: { id: scheduledPostId },
        data: {
          status: 'failed',
          error_message: 'LinkedIn not connected',
        },
      });
      return NextResponse.json(
        { error: 'LinkedIn not connected' },
        { status: 400 }
      );
    }

    // Check if token needs refresh
    let accessToken = scheduledPost.users.linkedin_access_token;
    const tokenExpiry = scheduledPost.users.linkedin_token_expiry;

    if (tokenExpiry && new Date(tokenExpiry) < new Date()) {
      console.log('[QStash] Access token expired, refreshing...');

      if (!scheduledPost.users.linkedin_refresh_token) {
        await prisma.scheduled_posts.update({
          where: { id: scheduledPostId },
          data: {
            status: 'failed',
            error_message: 'LinkedIn token expired and no refresh token available',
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
            refresh_token: scheduledPost.users.linkedin_refresh_token,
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
            error_message: 'Failed to refresh LinkedIn token',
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
        where: { id: scheduledPost.user_id },
        data: {
          linkedin_access_token: tokenData.access_token,
          linkedin_refresh_token: tokenData.refresh_token || scheduledPost.users.linkedin_refresh_token,
          linkedin_token_expiry: new Date(Date.now() + tokenData.expires_in * 1000),
        },
      });
    }

    // Determine author URN (personal profile or organization)
    let authorUrn: string;
    if (scheduledPost.post_as_page && scheduledPost.organization_id) {
      authorUrn = scheduledPost.organization_id;
    } else {
      // Get user's LinkedIn URN using OpenID Connect userinfo endpoint
      const profileResponse = await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!profileResponse.ok) {
        const error = await profileResponse.text();
        console.error('[QStash] Failed to get LinkedIn profile:', error);
        await prisma.scheduled_posts.update({
          where: { id: scheduledPostId },
          data: {
            status: 'failed',
            error_message: 'Failed to get LinkedIn profile',
          },
        });
        return NextResponse.json(
          { error: 'Failed to get LinkedIn profile' },
          { status: 400 }
        );
      }

      const profile = await profileResponse.json();
      authorUrn = `urn:li:person:${profile.sub}`;
    }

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
    const postPayload: any = {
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

      await prisma.scheduled_posts.update({
        where: { id: scheduledPostId },
        data: {
          status: 'failed',
          error_message: `LinkedIn API error: ${error}`,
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

