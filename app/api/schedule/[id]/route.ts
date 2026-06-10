import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const body = await req.json();
    const { postContent, scheduledFor, media } = body;

    const existingPost = await prisma.scheduledPost.findUnique({
      where: { id },
      select: { userId: true, status: true },
    });

    if (!existingPost) {
      return NextResponse.json({ error: 'Scheduled post not found' }, { status: 404 });
    }

    if (existingPost.userId !== decoded.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    if (existingPost.status !== 'pending') {
      return NextResponse.json(
        { error: 'Cannot edit a post that has already been posted or failed' },
        { status: 400 }
      );
    }

    if (scheduledFor) {
      const scheduledDate = new Date(scheduledFor);
      const now = new Date();
      const minScheduleTime = new Date(now.getTime() + 5 * 60 * 1000);

      if (scheduledDate < minScheduleTime) {
        return NextResponse.json(
          { error: 'Scheduled time must be at least 5 minutes in the future' },
          { status: 400 }
        );
      }
    }

    const updateData: any = {};
    if (postContent) updateData.postContent = postContent;
    if (scheduledFor) updateData.scheduledFor = new Date(scheduledFor);

    if (media !== undefined) {
      if (media === null) {
        updateData.hasMedia = false;
        updateData.mediaType = null;
        updateData.mediaUrl = null;
        updateData.mediaTitle = null;
        updateData.mediaDescription = null;
        updateData.mediaThumbnail = null;
      } else {
        updateData.hasMedia = true;
        updateData.mediaType = media.type || null;
        updateData.mediaUrl = media.url || null;
        updateData.mediaTitle = media.title || null;
        updateData.mediaDescription = media.description || null;
        updateData.mediaThumbnail = media.thumbnail || null;
      }
    }

    const updatedPost = await prisma.scheduledPost.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        postContent: true,
        scheduledFor: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        postAsPage: true,
        organizationName: true,
        hasMedia: true,
        mediaType: true,
        mediaUrl: true,
        mediaTitle: true,
        mediaDescription: true,
        mediaThumbnail: true,
      },
    });

    return NextResponse.json({
      success: true,
      scheduledPost: updatedPost,
      message: 'Scheduled post updated successfully',
    });
  } catch (error) {
    console.error('Update scheduled post error:', error);
    return NextResponse.json(
      { error: 'Failed to update scheduled post' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const existingPost = await prisma.scheduledPost.findUnique({
      where: { id },
      select: { userId: true, status: true },
    });

    if (!existingPost) {
      return NextResponse.json({ error: 'Scheduled post not found' }, { status: 404 });
    }

    if (existingPost.userId !== decoded.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    await prisma.scheduledPost.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Scheduled post deleted successfully',
    });
  } catch (error) {
    console.error('Delete scheduled post error:', error);
    return NextResponse.json(
      { error: 'Failed to delete scheduled post' },
      { status: 500 }
    );
  }
}
