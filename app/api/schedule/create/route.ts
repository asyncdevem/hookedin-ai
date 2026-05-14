import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { isPaidUser } from '@/lib/subscription';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  try {
    // Check rate limit
    const rateLimitResult = await checkRateLimit(req, 'schedule');
    if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
      return createRateLimitResponse(rateLimitResult.retryAfter);
    }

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

    // Get user with subscription info
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        subscriptionEndsAt: true,
        linkedinId: true,
        linkedinAccessToken: true,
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
          feature: 'postScheduling'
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

    const { 
      postContent, 
      scheduledFor, 
      postAsPage, 
      organizationId, 
      organizationName,
      media,
    } = await req.json();

    if (!postContent || !scheduledFor) {
      return NextResponse.json(
        { error: 'Post content and scheduled time are required' },
        { status: 400 }
      );
    }

    // If posting as organization, verify user has access to that organization
    if (postAsPage && organizationId) {
      const org = await prisma.linkedInOrganization.findFirst({
        where: {
          userId: user.id,
          organizationId,
          isActive: true,
        },
      });

      if (!org) {
        return NextResponse.json(
          { error: 'You do not have access to this organization' },
          { status: 403 }
        );
      }
    }

    // Validate scheduled time
    const scheduledDate = new Date(scheduledFor);
    const now = new Date();
    const minScheduleTime = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes from now

    if (scheduledDate < minScheduleTime) {
      return NextResponse.json(
        { error: 'Scheduled time must be at least 5 minutes in the future' },
        { status: 400 }
      );
    }

    // Create scheduled post
    const scheduledPost = await prisma.scheduledPost.create({
      data: {
        userId: user.id,
        postContent,
        scheduledFor: scheduledDate,
        status: 'pending',
        postAsPage: postAsPage || false,
        organizationId: organizationId || null,
        organizationName: organizationName || null,
        hasMedia: !!media,
        mediaType: media?.type || null,
        mediaUrl: media?.url || null,
        mediaTitle: media?.title || null,
        mediaDescription: media?.description || null,
        mediaThumbnail: media?.thumbnail || null,
      },
    });

    return NextResponse.json({
      success: true,
      scheduledPost: {
        id: scheduledPost.id,
        postContent: scheduledPost.postContent,
        scheduledFor: scheduledPost.scheduledFor,
        status: scheduledPost.status,
        createdAt: scheduledPost.createdAt,
      },
      message: 'Post scheduled successfully',
    });
  } catch (error) {
    console.error('Schedule post error:', error);
    return NextResponse.json(
      { error: 'Failed to schedule post' },
      { status: 500 }
    );
  }
}
