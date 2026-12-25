import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { logActivity } from '@/lib/admin-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

// GET - List all non-expired media for user with filters
export async function GET(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const fileType = searchParams.get('type');
    const search = searchParams.get('search');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    const { getEffectivePlanForUser } = await import('@/lib/plan-limits');
    const effective = await getEffectivePlanForUser(userId);
    const retentionMonths = effective?.plan.limits.mediaRetentionMonths ?? 1;
    const cutoff = new Date();
    cutoff.setUTCMonth(cutoff.getUTCMonth() - retentionMonths);

    // Preserve media attached to future pending scheduled posts
    const activeScheduledMedia = await prisma.scheduled_posts.findMany({
      where: {
        user_id: userId,
        status: 'pending',
        scheduled_for: { gt: new Date() },
        has_media: true,
        media_url: { not: null },
      },
      select: { media_url: true },
    });
    const protectedUrls = activeScheduledMedia
      .map((p) => p.media_url)
      .filter((u): u is string => Boolean(u));

    const where: any = {
      user_id: userId,
      AND: [
        {
          OR: [
            { created_at: { gte: cutoff } },
            ...(protectedUrls.length > 0 ? [{ file_url: { in: protectedUrls } }] : []),
          ],
        },
      ],
    };

    if (fileType && fileType !== 'all') {
      where.file_type = fileType;
    }

    if (search) {
      where.AND.push({
        OR: [
          { file_name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { alt_text: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    const [media, total] = await Promise.all([
      prisma.media_library.findMany({
        where,
        orderBy: { created_at: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.media_library.count({ where }),
    ]);

    const enriched = media.map((item) => {
      const expiresAt = new Date(item.created_at);
      expiresAt.setUTCMonth(expiresAt.getUTCMonth() + retentionMonths);
      return {
        ...item,
        expires_at: expiresAt.toISOString(),
        protected_by_scheduled_post: protectedUrls.includes(item.file_url),
      };
    });

    return NextResponse.json({
      media: enriched,
      total,
      limit,
      offset,
      retentionMonths,
      hasMore: offset + limit < total,
    });
  } catch (error) {
    console.error('Failed to fetch media:', error);
    return NextResponse.json({ error: 'Failed to fetch media' }, { status: 500 });
  }
}

// POST - Upload new media
export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    const description = formData.get('description') as string || '';
    const altText = formData.get('altText') as string || '';
    const tagsStr = formData.get('tags') as string || '';
    
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type' }, { status: 400 });
    }

    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json({ error: 'File size exceeds 10MB limit' }, { status: 400 });
    }

    // Upload to S3
    const buffer = Buffer.from(await file.arrayBuffer());
    const fileName = `media/${userId}/${crypto.randomUUID()}-${file.name}`;
    
    const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
    const s3Client = new S3Client({
      region: process.env.S3_REGION || 'auto',
      endpoint: process.env.S3_ENDPOINT,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
    });

    await s3Client.send(new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: fileName,
      Body: buffer,
      ContentType: file.type,
    }));

    const fileUrl = `${process.env.S3_ENDPOINT}/${process.env.S3_BUCKET}/${fileName}`;

    // Get image dimensions if it's an image
    let width: number | undefined;
    let height: number | undefined;
    if (file.type.startsWith('image/')) {
      try {
        const sharp = require('sharp');
        const metadata = await sharp(buffer).metadata();
        width = metadata.width;
        height = metadata.height;
      } catch (e) {
        console.warn('Failed to get image dimensions:', e);
      }
    }

    // Determine file type category
    const fileType = file.type.startsWith('image/') ? 'image' : 'document';

    // Parse tags
    const tags = tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(Boolean) : [];

    // Save to database
    const media = await prisma.media_library.create({
      data: {
        id: crypto.randomUUID(),
        user_id: userId,
        file_name: file.name,
        file_type: fileType,
        file_size: file.size,
        file_url: fileUrl,
        mime_type: file.type,
        width,
        height,
        description,
        alt_text: altText || file.name,
        tags,
      },
    });

    // Log activity
    await logActivity(userId, 'media_uploaded', {
      mediaId: media.id,
      fileName: file.name,
      fileType,
      fileSize: file.size,
    }, req);

    return NextResponse.json({ media }, { status: 201 });
  } catch (error) {
    console.error('Failed to upload media:', error);
    return NextResponse.json({ error: 'Failed to upload media' }, { status: 500 });
  }
}
