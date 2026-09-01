import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { prisma } from './prisma';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

export interface PlatformAdminUser {
  id: string;
  email: string;
  name?: string;
  role: string;
  isPlatformAdmin: boolean;
}

/**
 * Verify if the authenticated user is a platform admin
 * Platform admin is specifically info.adnansultan@gmail.com with is_platform_admin = true
 */
export async function verifyPlatformAdmin(request: NextRequest): Promise<{
  authorized: boolean;
  user?: PlatformAdminUser;
  error?: string;
}> {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { authorized: false, error: 'Missing or invalid authorization header' };
    }

    const token = authHeader.substring(7);
    
    // Verify JWT token
    let decoded: any;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      return { authorized: false, error: 'Invalid or expired token' };
    }

    if (!decoded.userId) {
      return { authorized: false, error: 'Invalid token payload' };
    }

    // Fetch user from database
    const user = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        is_platform_admin: true,
        is_active: true,
      },
    });

    if (!user) {
      return { authorized: false, error: 'User not found' };
    }

    if (!user.is_active) {
      return { authorized: false, error: 'User account is inactive' };
    }

    // Check if user is platform admin
    if (!user.is_platform_admin) {
      return { 
        authorized: false, 
        error: 'Access denied: Platform admin privileges required' 
      };
    }

    return {
      authorized: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name || undefined,
        role: user.role,
        isPlatformAdmin: user.is_platform_admin,
      },
    };
  } catch (error) {
    console.error('Platform admin verification error:', error);
    return { 
      authorized: false, 
      error: 'Internal server error during authorization' 
    };
  }
}

/**
 * Middleware wrapper for platform admin routes
 * Returns 403 if user is not a platform admin
 */
export async function withPlatformAdmin(
  request: NextRequest,
  handler: (req: NextRequest, user: PlatformAdminUser) => Promise<NextResponse>
): Promise<NextResponse> {
  const { authorized, user, error } = await verifyPlatformAdmin(request);

  if (!authorized) {
    return NextResponse.json(
      { error: error || 'Unauthorized access' },
      { status: 403 }
    );
  }

  return handler(request, user!);
}

/**
 * Check if email is the platform admin email
 * Used for client-side checks
 */
export function isPlatformAdminEmail(email: string): boolean {
  return email.toLowerCase() === 'info.adnansultan@gmail.com';
}

/**
 * Log platform admin actions for audit trail
 */
export async function logPlatformAdminAction(
  userId: string,
  action: string,
  metadata?: Record<string, any>,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  try {
    await prisma.activity_logs.create({
      data: {
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        user_id: userId,
        action: `PLATFORM_ADMIN: ${action}`,
        metadata: metadata ? JSON.stringify(metadata) : null,
        ip_address: ipAddress || null,
        user_agent: userAgent || null,
      },
    });
  } catch (error) {
    console.error('Failed to log platform admin action:', error);
  }
}
