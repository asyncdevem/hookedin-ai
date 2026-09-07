import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';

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
    // Verify authentication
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
    const { postId, scheduledPostId, content } = body;

    if (!content || typeof content !== 'string') {
      return NextResponse.json({ error: 'Post content is required' }, { status: 400 });
    }

    if (!postId && !scheduledPostId) {
      return NextResponse.json(
        { error: 'Either postId or scheduledPostId is required' },
        { status: 400 }
      );
    }

    // Step 1: Analyze content with AI
    const analyzeResponse = await fetch(
      `${process.env.NEXT_PUBLIC_APP_URL}/api/og-assets/analyze`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content }),
      }
    );

    if (!analyzeResponse.ok) {
      const error = await analyzeResponse.json();
      return NextResponse.json(
        { error: error.error || 'Failed to analyze content' },
        { status: analyzeResponse.status }
      );
    }

    const { design } = await analyzeResponse.json();

    // Step 2: Generate image using Vercel OG
    const designParam = encodeURIComponent(JSON.stringify(design));
    const generateUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/og-assets/generate?design=${designParam}`;
    
    const imageResponse = await fetch(generateUrl);

    if (!imageResponse.ok) {
      return NextResponse.json(
        { error: 'Failed to generate image' },
        { status: 500 }
      );
    }

    // Get image buffer
    const imageBuffer = await imageResponse.arrayBuffer();
    const imageSize = imageBuffer.byteLength;

    // Step 3: Upload to S3
    const assetId = uuidv4();
    const fileName = `og-assets/${userId}/${assetId}.png`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: fileName,
        Body: Buffer.from(imageBuffer),
        ContentType: 'image/png',
        // Note: Prisma Object Store (Tigris) may not support ACL
        // Public access is controlled at the bucket level
      })
    );

    // Construct public URL (same as existing media upload pattern)
    const imageUrl = `${process.env.S3_ENDPOINT}/${process.env.S3_BUCKET}/${fileName}`;

    // Step 4: Save asset record to database
    const asset = await prisma.og_assets.create({
      data: {
        id: assetId,
        user_id: userId,
        post_id: postId || null,
        scheduled_post_id: scheduledPostId || null,
        design_json: JSON.stringify(design),
        template_type: design.template,
        image_url: imageUrl,
        file_size: imageSize,
        width: 1200,
        height: 1200,
        status: 'ready',
        attached: false,
      },
    });

    return NextResponse.json({
      success: true,
      asset: {
        id: asset.id,
        imageUrl: asset.image_url,
        templateType: asset.template_type,
        fileSize: asset.file_size,
        width: asset.width,
        height: asset.height,
        createdAt: asset.created_at,
      },
    });
  } catch (error) {
    console.error('Asset creation error:', error);
    return NextResponse.json(
      { error: 'Failed to create OG asset' },
      { status: 500 }
    );
  }
}
