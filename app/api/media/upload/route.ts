import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { uploadToS3, generateFileKey } from '@/lib/s3';

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Validate file type
    const validImageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    const validVideoTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo'];
    const validDocTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    
    const allValidTypes = [...validImageTypes, ...validVideoTypes, ...validDocTypes];

    if (!allValidTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Supported: images (JPEG, PNG, GIF, WebP), videos (MP4, MOV), documents (PDF, DOC, DOCX)' },
        { status: 400 }
      );
    }

    // Validate file size
    const isVideo = validVideoTypes.includes(file.type);
    const maxSize = isVideo ? 100 * 1024 * 1024 : 10 * 1024 * 1024; // 100MB for video, 10MB for images/docs

    if (file.size > maxSize) {
      return NextResponse.json(
        { error: `File too large. Max ${isVideo ? '100MB' : '10MB'} for ${isVideo ? 'videos' : 'images/documents'}` },
        { status: 400 }
      );
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Generate unique key
    const fileKey = generateFileKey(file.name);

    // Upload to S3
    const fileUrl = await uploadToS3(buffer, fileKey, file.type);

    console.log(`[Media Upload] Uploaded file: ${fileKey} -> ${fileUrl}`);

    return NextResponse.json({
      success: true,
      url: fileUrl,
      key: fileKey,
      type: file.type,
      size: file.size,
      name: file.name,
    });
  } catch (error: any) {
    console.error('[Media Upload] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to upload media' },
      { status: 500 }
    );
  }
}

