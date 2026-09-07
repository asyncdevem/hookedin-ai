import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';

const s3Client = new S3Client({
  region: process.env.S3_REGION || 'auto',
  endpoint: process.env.S3_ENDPOINT,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID!,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
  },
});

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;

    // Get asset
    const asset = await prisma.og_assets.findUnique({
      where: { id },
    });

    if (!asset || asset.user_id !== payload.userId) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    // If asset is attached, unset media info from post
    if (asset.attached) {
      if (asset.post_id) {
        await prisma.posts.update({
          where: { id: asset.post_id },
          data: {
            has_media: false,
            media_type: null,
            media_url: null,
            updated_at: new Date(),
          },
        });
      } else if (asset.scheduled_post_id) {
        await prisma.scheduled_posts.update({
          where: { id: asset.scheduled_post_id },
          data: {
            has_media: false,
            media_type: null,
            media_url: null,
            updated_at: new Date(),
          },
        });
      }
    }

    // Delete from S3
    try {
      const key = asset.image_url.split('/').slice(-3).join('/');
      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: process.env.S3_BUCKET!,
          Key: key,
        })
      );
    } catch (error) {
      console.error('Failed to delete S3 object:', error);
      // Continue even if S3 deletion fails
    }

    // Delete from database
    await prisma.og_assets.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Asset deleted successfully',
    });
  } catch (error) {
    console.error('Asset deletion error:', error);
    return NextResponse.json(
      { error: 'Failed to delete asset' },
      { status: 500 }
    );
  }
}
