import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { uploadToS3, generateFileKey } from '@/lib/s3';
import { fileTypeFromBuffer } from 'file-type';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { logError, createErrorResponse } from '@/lib/error-handler';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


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

  // SECURITY: Rate limiting - 20 uploads per minute
  const rateLimitResult = await checkRateLimit(req, 'upload');
  if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
    return createRateLimitResponse(rateLimitResult.retryAfter);
  }

  let file: File | null = null;
  
  try {
    const formData = await req.formData();
    file = formData.get('file') as File;

    console.log('[Media Upload] Received request:', {
      hasFile: !!file,
      fileName: file?.name,
      fileSize: file?.size,
      fileType: file?.type,
    });

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Convert file to buffer first for magic byte validation
    console.log('[Media Upload] Converting file to buffer...');
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // SECURITY: Validate file type using magic bytes (not just MIME type)
    const detectedType = await fileTypeFromBuffer(buffer);
    
    if (!detectedType) {
      console.log('[Media Upload] Unable to detect file type from magic bytes');
      return NextResponse.json(
        { error: 'Unable to verify file type. File may be corrupted or invalid.' },
        { status: 400 }
      );
    }

    console.log('[Media Upload] Detected file type:', detectedType.mime, 'Client claimed:', file.type);

    // Validate file type against whitelist
    const validImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const validVideoTypes = ['video/mp4', 'video/quicktime'];
    const validDocTypes = ['application/pdf'];
    
    const allValidTypes = [...validImageTypes, ...validVideoTypes, ...validDocTypes];

    // Check actual file type (magic bytes), not client-provided MIME type
    if (!allValidTypes.includes(detectedType.mime)) {
      console.log('[Media Upload] Invalid file type detected:', detectedType.mime);
      return NextResponse.json(
        { 
          error: `Invalid file type detected: ${detectedType.mime}. Supported: images (JPEG, PNG, GIF, WebP), videos (MP4, MOV), documents (PDF)` 
        },
        { status: 400 }
      );
    }

    // Additional security: Check if client MIME type matches detected type (warn about spoofing)
    if (file.type && file.type !== detectedType.mime) {
      console.warn('[Media Upload] ⚠️  MIME type mismatch! Client:', file.type, 'Detected:', detectedType.mime);
      // Continue but use detected type for upload
    }

    // Validate file size
    const isVideo = validVideoTypes.includes(detectedType.mime);
    const maxSize = isVideo ? 100 * 1024 * 1024 : 10 * 1024 * 1024; // 100MB for video, 10MB for images/docs

    if (file.size > maxSize) {
      console.log('[Media Upload] File too large:', file.size);
      return NextResponse.json(
        { error: `File too large. Max ${isVideo ? '100MB' : '10MB'} for ${isVideo ? 'videos' : 'images/documents'}` },
        { status: 400 }
      );
    }

    // Generate unique key
    console.log('[Media Upload] Generating file key...');
    const fileKey = generateFileKey(file.name);
    console.log('[Media Upload] Generated file key:', fileKey);

    // Upload to S3 (use detected MIME type, not client-provided)
    console.log('[Media Upload] Uploading to S3...');
    const fileUrl = await uploadToS3(buffer, fileKey, detectedType.mime);

    console.log(`[Media Upload] ✅ Success! Uploaded file: ${fileKey} -> ${fileUrl}`);

    return NextResponse.json({
      success: true,
      url: fileUrl,
      key: fileKey,
      type: detectedType.mime, // Return actual detected type
      size: file.size,
      name: file.name,
    });
  } catch (error: any) {
    // SECURITY: Sanitize error messages in production
    logError('Media Upload', error, { fileName: file?.name, fileSize: file?.size });
    return createErrorResponse(error, 500, 'Failed to upload media');
  }
}

