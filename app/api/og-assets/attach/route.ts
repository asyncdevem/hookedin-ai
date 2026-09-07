import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'No authorization header' }, { status: 401 });
    }

    const token = authHeader.replace('Bearer ', '');
    const payload = verifyToken(token);

    if (!payload || !payload.userId) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const userId = payload.userId;
    const body = await req.json();
    const { assetId, postId, scheduledPostId } = body;

    if (!assetId) {
      return NextResponse.json({ error: 'Asset ID is required' }, { status: 400 });
    }

    if (!postId && !scheduledPostId) {
      return NextResponse.json(
        { error: 'Either postId or scheduledPostId is required' },
        { status: 400 }
      );
    }

    // Verify asset belongs to user
    const asset = await prisma.og_assets.findUnique({
      where: { id: assetId },
    });

    if (!asset || asset.user_id !== userId) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    // Detach any previously attached assets for this post
    if (postId) {
      await prisma.og_assets.updateMany({
        where: {
          post_id: postId,
          user_id: userId,
          attached: true,
        },
        data: {
          attached: false,
        },
      });
    } else if (scheduledPostId) {
      await prisma.og_assets.updateMany({
        where: {
          scheduled_post_id: scheduledPostId,
          user_id: userId,
          attached: true,
        },
        data: {
          attached: false,
        },
      });
    }

    // Attach the selected asset
    const updatedAsset = await prisma.og_assets.update({
      where: { id: assetId },
      data: {
        attached: true,
        updated_at: new Date(),
      },
    });

    // Update the post/scheduled post with media info
    if (postId) {
      await prisma.posts.update({
        where: { id: postId },
        data: {
          has_media: true,
          media_type: 'image',
          media_url: updatedAsset.image_url,
          updated_at: new Date(),
        },
      });
    } else if (scheduledPostId) {
      await prisma.scheduled_posts.update({
        where: { id: scheduledPostId },
        data: {
          has_media: true,
          media_type: 'image',
          media_url: updatedAsset.image_url,
          updated_at: new Date(),
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Asset attached successfully',
      asset: {
        id: updatedAsset.id,
        imageUrl: updatedAsset.image_url,
        attached: updatedAsset.attached,
      },
    });
  } catch (error) {
    console.error('Asset attach error:', error);
    return NextResponse.json(
      { error: 'Failed to attach asset' },
      { status: 500 }
    );
  }
}
