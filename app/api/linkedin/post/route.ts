import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { isPaidUser } from '@/lib/subscription';
import { buildLinkedInShareContent } from '@/lib/linkedin-media';
import crypto from 'crypto';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


/**
 * Post immediately to LinkedIn (Post Now feature)
 * Supports text posts and media (images, videos, documents, articles)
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
    const user = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        linkedin_id: true,
        linkedin_access_token: true,
        linkedin_token_expiry: true,
        subscription_tier: true,
        subscription_status: true,
        subscription_ends_at: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if user has Pro subscription
    if (!isPaidUser(user.subscription_tier, user.subscription_status, user.subscription_ends_at)) {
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
    if (!user.linkedin_id || !user.linkedin_access_token) {
      return NextResponse.json(
        { error: 'LinkedIn account not connected. Please connect your LinkedIn account first.' },
        { status: 400 }
      );
    }

    // Check if token is expired
    if (user.linkedin_token_expiry && new Date(user.linkedin_token_expiry) < new Date()) {
      return NextResponse.json(
        { error: 'LinkedIn token expired. Please reconnect your LinkedIn account.' },
        { status: 401 }
      );
    }

    const { 
      content, 
      visibility = 'PUBLIC',
      media,
    } = await req.json();

    if (!content) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 });
    }

    // Determine author URN (personal member profile)
    const profileResponse = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: {
        'Authorization': `Bearer ${user.linkedin_access_token}`,
      },
    });

    if (!profileResponse.ok) {
      return NextResponse.json(
        { error: 'Failed to get LinkedIn profile. Please reconnect your account.' },
        { status: 401 }
      );
    }

    const profile = await profileResponse.json();
    const authorUrn = `urn:li:person:${profile.sub}`;

    // Build share content with media handling
    const shareContent = await buildLinkedInShareContent(
      user.linkedin_access_token,
      authorUrn,
      content,
      media || null
    );

    // Create post on LinkedIn
    const postResponse = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${user.linkedin_access_token}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify({
        author: authorUrn,
        lifecycleState: 'PUBLISHED',
        specificContent: {
          'com.linkedin.ugc.ShareContent': shareContent,
        },
        visibility: {
          'com.linkedin.ugc.MemberNetworkVisibility': visibility,
        },
      }),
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

    // Save the posted content to database as a record
    await prisma.posts.create({
      data: {
        id: crypto.randomUUID(),
        user_id: user.id,
        title: content.substring(0, 100) || 'LinkedIn Post',
        raw_content: content,
        formatted_content: content,
        post_type: 'linkedin_post',
        has_media: !!media,
        created_at: new Date(),
        updated_at: new Date(),
      },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: user.id,
        action: 'linkedin_post_now',
        metadata: JSON.stringify({
          postId: postData.id,
          hasMedia: !!media,
          mediaType: media?.type,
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

