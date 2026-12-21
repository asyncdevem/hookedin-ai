import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyAdmin, logActivity } from '@/lib/admin-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// SECURITY: Schema with UUID validation
const paramsSchema = z.object({
  id: z.string().uuid('Invalid user ID format'),
});

const updateUserSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.enum(['user', 'admin']).optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  
  // SECURITY: Validate UUID format
  const validation = paramsSchema.safeParse({ id });
  if (!validation.success) {
    return NextResponse.json({ 
      error: 'Invalid user ID format',
      details: validation.error.issues 
    }, { status: 400 });
  }
  
  const user = await prisma.users.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      niche: true,
      default_tone: true,
      role: true,
      is_active: true,
      last_login_at: true,
      created_at: true,
      updated_at: true,
      posts: {
        select: {
          id: true,
          title: true,
          created_at: true,
        },
        orderBy: { created_at: 'desc' },
        take: 10,
      },
      api_keys: {
        select: {
          id: true,
          provider: true,
          created_at: true,
        },
      },
      activity_logs: {
        select: {
          id: true,
          action: true,
          created_at: true,
        },
        orderBy: { created_at: 'desc' },
        take: 20,
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  return NextResponse.json(user);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    
    // SECURITY: Validate UUID format
    const paramValidation = paramsSchema.safeParse({ id });
    if (!paramValidation.success) {
      return NextResponse.json({ 
        error: 'Invalid user ID format',
        details: paramValidation.error.issues 
      }, { status: 400 });
    }
    
    const body = await req.json();
    const data = updateUserSchema.parse(body);

    // Prevent admins from locking themselves out of the panel.
    if (id === adminId && (data.isActive === false || data.role === 'user')) {
      return NextResponse.json(
        { error: 'You cannot deactivate or demote your own account' },
        { status: 400 }
      );
    }

    // Transform camelCase to snake_case for database
    const dbData: { is_active?: boolean; role?: string } = {};
    if (data.isActive !== undefined) dbData.is_active = data.isActive;
    if (data.role !== undefined) dbData.role = data.role;

    const user = await prisma.users.update({
      where: { id },
      data: dbData,
      select: {
        id: true,
        email: true,
        is_active: true,
        role: true,
      },
    });

    await logActivity(adminId, 'admin_update_user', { targetUserId: id, changes: data }, req);

    // Return camelCase for frontend
    return NextResponse.json({
      id: user.id,
      email: user.email,
      isActive: user.is_active,
      role: user.role,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  
  // SECURITY: Validate UUID format
  const validation = paramsSchema.safeParse({ id });
  if (!validation.success) {
    return NextResponse.json({ 
      error: 'Invalid user ID format',
      details: validation.error.issues 
    }, { status: 400 });
  }
  
  if (id === adminId) {
    return NextResponse.json({ error: 'Cannot delete yourself' }, { status: 400 });
  }

  await prisma.users.delete({ where: { id } });
  await logActivity(adminId, 'admin_delete_user', { targetUserId: id }, req);

  return NextResponse.json({ success: true });
}
