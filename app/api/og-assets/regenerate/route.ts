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
    const { assetId, content } = body;

    if (!assetId || !content) {
      return NextResponse.json(
        { error: 'Asset ID and content are required' },
        { status: 400 }
      );
    }

    // Get existing asset
    const existingAsset = await prisma.og_assets.findUnique({
      where: { id: assetId },
    });

    if (!existingAsset || existingAsset.user_id !== userId) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    // Delete old image from S3
    try {
      const oldKey = existingAsset.image_url.split('/').slice(-3).join('/');
      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: process.env.S3_BUCKET!,
          Key: oldKey,
        })
      );
    } catch (error) {
      console.error('Failed to delete old S3 object:', error);
      // Continue even if deletion fails
    }

    // Delete old asset record
    await prisma.og_assets.delete({
      where: { id: assetId },
    });

    // Create new asset using the create endpoint
    const createResponse = await fetch(
      `${process.env.NEXT_PUBLIC_APP_URL}/api/og-assets/create`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          postId: existingAsset.post_id,
          scheduledPostId: existingAsset.scheduled_post_id,
          content,
        }),
      }
    );

    if (!createResponse.ok) {
      const error = await createResponse.json();
      return NextResponse.json(
        { error: error.error || 'Failed to regenerate asset' },
        { status: createResponse.status }
      );
    }

    const result = await createResponse.json();

    return NextResponse.json({
      success: true,
      asset: result.asset,
    });
  } catch (error) {
    console.error('Asset regeneration error:', error);
    return NextResponse.json(
      { error: 'Failed to regenerate asset' },
      { status: 500 }
    );
  }
}
