import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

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
    const where: any = { user_id: userId };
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
        linkedin_post_id: true,
        error_message: true,
        created_at: true,
        qstash_message_id: true,
      },
    });

    return NextResponse.json({
      success: true,
      scheduledPosts,
      count: scheduledPosts.length,
    });
  } catch (error: any) {
    console.error('[Schedule List] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
