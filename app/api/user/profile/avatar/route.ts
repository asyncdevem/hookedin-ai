import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { v4 as uuidv4 } from 'uuid';
import { fileTypeFromBuffer } from 'file-type';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

// Rate limiting helper (simple in-memory store - use Redis in production)
const uploadRateLimits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(userId: string, maxRequests: number = 5, windowMs: number = 60000): boolean {
  const now = Date.now();
  const userLimit = uploadRateLimits.get(userId);

  if (!userLimit || now > userLimit.resetAt) {
    uploadRateLimits.set(userId, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (userLimit.count >= maxRequests) {
    return false;
  }

  userLimit.count++;
  return true;
}

/**
 * POST /api/user/profile/avatar
 * Upload or update user profile picture
 * Security: Rate limited, file type validated, size limited
 */
export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Rate limiting: 5 uploads per minute
  if (!checkRateLimit(userId, 5, 60000)) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      { status: 429 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get('avatar') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Convert file to buffer for magic byte validation
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // SECURITY: Validate file type using magic bytes (not just MIME type)
    const detectedType = await fileTypeFromBuffer(buffer);
    
    if (!detectedType) {
      return NextResponse.json(
        { error: 'Unable to verify file type. File may be corrupted or invalid.' },
        { status: 400 }
      );
    }

    // Validate file type against whitelist
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(detectedType.mime)) {
      return NextResponse.json(
        { error: `Invalid file type detected: ${detectedType.mime}. Only JPEG, PNG, WEBP, and GIF are allowed.` },
        { status: 400 }
      );
    }

    // Warn about MIME type spoofing
    if (file.type && file.type !== detectedType.mime) {
      console.warn('[Avatar Upload] ⚠️  MIME type mismatch! Client:', file.type, 'Detected:', detectedType.mime);
    }

    // Validate file size (max 5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: 'File too large. Maximum size is 5MB.' },
        { status: 400 }
      );
    }

    // Convert buffer to base64 for storage (already converted above)
    const base64 = buffer.toString('base64');
    const dataUrl = `data:${detectedType.mime};base64,${base64}`; // Use detected MIME type

    // Use Prisma MCP to update user avatar
    const projectId = process.env.PRISMA_PROJECT_ID || 'proj_cmkjlk14q07ovywflrpozycy7';
    const databaseId = process.env.PRISMA_DATABASE_ID || 'db_cmkjlk14q07otywfl11o6vjm9';

    // For now, we'll use direct Prisma client (MCP would be called from server action)
    const { prisma } = await import('@/lib/prisma');
    
    const user = await prisma.users.update({
      where: { id: userId },
      data: {
        avatar: dataUrl,
        updated_at: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
      },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: uuidv4(),
        user_id: userId,
        action: 'profile_avatar_updated',
        metadata: JSON.stringify({
          fileType: detectedType.mime, // Log actual detected type
          fileSize: file.size,
          timestamp: new Date().toISOString(),
        }),
        ip_address: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
        user_agent: req.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Profile picture updated successfully',
      avatar: user.avatar,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    console.error('Avatar upload error:', error);
    return NextResponse.json(
      { error: 'Failed to upload profile picture' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/user/profile/avatar
 * Remove user profile picture
 * Security: Authenticated users only
 */
export async function DELETE(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { prisma } = await import('@/lib/prisma');
    
    const user = await prisma.users.update({
      where: { id: userId },
      data: {
        avatar: null,
        updated_at: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: uuidv4(),
        user_id: userId,
        action: 'profile_avatar_removed',
        metadata: JSON.stringify({
          timestamp: new Date().toISOString(),
        }),
        ip_address: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
        user_agent: req.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Profile picture removed successfully',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: null,
      },
    });
  } catch (error) {
    console.error('Avatar delete error:', error);
    return NextResponse.json(
      { error: 'Failed to remove profile picture' },
      { status: 500 }
    );
  }
}
