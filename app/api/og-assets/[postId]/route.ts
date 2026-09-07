import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// GET /api/og-assets/:postId - Get all assets for a post
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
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

    const { postId } = await params;
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type'); // 'draft' or 'scheduled'

    // Query based on post type
    const assets = await prisma.og_assets.findMany({
      where: {
        user_id: payload.userId,
        ...(type === 'scheduled'
          ? { scheduled_post_id: postId }
          : { post_id: postId }),
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return NextResponse.json({
      success: true,
      assets: assets.map((asset) => ({
        id: asset.id,
        imageUrl: asset.image_url,
        templateType: asset.template_type,
        fileSize: asset.file_size,
        width: asset.width,
        height: asset.height,
        attached: asset.attached,
        status: asset.status,
        createdAt: asset.created_at,
      })),
    });
  } catch (error) {
    console.error('Failed to fetch assets:', error);
    return NextResponse.json(
      { error: 'Failed to fetch assets' },
      { status: 500 }
    );
  }
}
