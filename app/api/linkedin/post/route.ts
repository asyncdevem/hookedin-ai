import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { isPaidUser } from '@/lib/subscription';

/**
 * Post immediately to LinkedIn (Post Now feature)
 * Supports text posts and media (images, videos, documents)
 */
export async function POST(req: NextRequest) {
  try {
    // Verify authentication
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    // Get user with LinkedIn credentials
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        linkedinId: true,
        linkedinAccessToken: true,
        linkedinTokenExpiry: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        subscriptionEndsAt: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if user has Pro subscription
    if (!isPaidUser(user.subscriptionTier, user.subscriptionStatus, user.subscriptionEndsAt)) {
      return NextResponse.json(
        { 
          error: 'This feature requires a Pro subscription',
          upgradeUrl: '/upgrade',
          feature: 'linkedinPosting'
        },
        { status: 403 }
      );
    }

    // Check if user has LinkedIn connected
    if (!user.linkedinId || !user.linkedinAccessToken) {
      return NextResponse.json(
        { error: 'LinkedIn account not connected. Please connect your LinkedIn account first.' },
        { status: 400 }
      );
    }

    // Check if token is expired
    if (user.linkedinTokenExpiry && new Date(user.linkedinTokenExpiry) < new Date()) {
      return NextResponse.json(
        { error: 'LinkedIn token expired. Please reconnect your LinkedIn account.' },
        { status: 401 }
      );
    }

    const { 
      content, 
      visibility = 'PUBLIC',
      media,
      postAsPage = false,
      organizationId,
    } = await req.json();

    if (!content) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 });
    }

    // Determine author URN (personal or organization)
    let authorUrn: string;
    
    if (postAsPage && organizationId) {
      // Post as organization
      authorUrn = organizationId;
    } else {
      // Post as personal profile
      const profileResponse = await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: {
          'Authorization': `Bearer ${user.linkedinAccessToken}`,
        },
      });

      if (!profileResponse.ok) {
        return NextResponse.json(
          { error: 'Failed to get LinkedIn profile. Please reconnect your account.' },
          { status: 401 }
        );
      }

      const profile = await profileResponse.json();
      authorUrn = `urn:li:person:${profile.sub}`;
    }

    // Build post payload
    const postPayload: any = {
      author: authorUrn,
      lifecycleState: 'PUBLISHED',
      visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': visibility,
      },
    };

    // Handle media attachments
    if (media && media.url) {
      // For now, we'll support article links
      // Full media upload requires LinkedIn's media upload API
      postPayload.specificContent = {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: {
            text: content,
          },
          shareMediaCategory: 'ARTICLE',
          media: [
            {
              status: 'READY',
              description: {
                text: media.description || '',
              },
              originalUrl: media.url,
              title: {
                text: media.title || '',
              },
            },
          ],
        },
      };
    } else {
      // Text-only post
      postPayload.specificContent = {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: {
            text: content,
          },
          shareMediaCategory: 'NONE',
        },
      };
    }

    // Create post on LinkedIn
    const postResponse = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${user.linkedinAccessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify(postPayload),
    });

    if (!postResponse.ok) {
      const errorData = await postResponse.json();
      console.error('LinkedIn post error:', errorData);
      return NextResponse.json(
        { error: 'Failed to post to LinkedIn', details: errorData },
        { status: postResponse.status }
      );
    }

    const postData = await postResponse.json();

    // Log activity
    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: 'linkedin_post_now',
        metadata: JSON.stringify({
          postId: postData.id,
          hasMedia: !!media,
          mediaType: media?.type,
          postAsPage,
          organizationId: postAsPage ? organizationId : null,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      postId: postData.id,
      message: 'Successfully posted to LinkedIn',
    });
  } catch (error) {
    console.error('LinkedIn posting error:', error);
    return NextResponse.json(
      { error: 'Failed to post to LinkedIn' },
      { status: 500 }
    );
  }
}
