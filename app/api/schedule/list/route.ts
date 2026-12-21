import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import type { Prisma } from '@prisma/client';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

export async function GET(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status'); // Filter by status

    // Build query
    const where: Prisma.scheduled_postsWhereInput = { user_id: userId };
    if (status) {
      where.status = status;
    }

    // Fetch scheduled posts
    const scheduledPosts = await prisma.scheduled_posts.findMany({
      where,
      orderBy: {
        scheduled_for: 'asc',
      },
      select: {
        id: true,
        post_content: true,
        scheduled_for: true,
        status: true,
        post_as_page: true,
        organization_name: true,
        has_media: true,
        media_type: true,
        media_url: true,
        media_title: true,
        linkedin_post_id: true,
        error_message: true,
        created_at: true,
        qstash_message_id: true,
      },
    });

    // Transform to camelCase for frontend
    const transformedPosts = scheduledPosts.map((post) => ({
      id: post.id,
      postContent: post.post_content,
      scheduledFor: post.scheduled_for,
      status: post.status,
      postAsPage: post.post_as_page,
      organizationName: post.organization_name,
      hasMedia: post.has_media,
      mediaType: post.media_type,
      mediaUrl: post.media_url,
      mediaTitle: post.media_title,
      linkedinPostId: post.linkedin_post_id,
      errorMessage: post.error_message,
      createdAt: post.created_at,
      qstashMessageId: post.qstash_message_id,
    }));

    return NextResponse.json({
      success: true,
      scheduledPosts: transformedPosts,
      count: transformedPosts.length,
    });
  } catch (error) {
    console.error('[Schedule List] Error:', error);
    // Don't leak internal error details to the client.
    return NextResponse.json({ error: 'Could not load scheduled posts' }, { status: 500 });
  }
}

