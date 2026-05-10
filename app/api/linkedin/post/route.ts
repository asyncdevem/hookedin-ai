import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { isPaidUser } from '@/lib/subscription';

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

    const { content, visibility = 'PUBLIC' } = await req.json();

    if (!content) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 });
    }

    // Get LinkedIn user URN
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
    const authorUrn = `urn:li:person:${profile.sub}`;

    // Create post on LinkedIn
    const postResponse = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${user.linkedinAccessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify({
        author: authorUrn,
        lifecycleState: 'PUBLISHED',
        specificContent: {
          'com.linkedin.ugc.ShareContent': {
            shareCommentary: {
              text: content,
            },
            shareMediaCategory: 'NONE',
          },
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
