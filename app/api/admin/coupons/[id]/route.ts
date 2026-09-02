import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// SECURITY: Schema with UUID validation
const paramsSchema = z.object({
  id: z.string().uuid('Invalid coupon ID format'),
});

// PATCH - Update coupon (activate/deactivate)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // SECURITY: Validate UUID format
    const paramValidation = paramsSchema.safeParse({ id });
    if (!paramValidation.success) {
      return NextResponse.json({ 
        error: 'Invalid coupon ID format',
        details: paramValidation.error.issues 
      }, { status: 400 });
    }
    
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    // Check if user is admin
    const admin = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (admin?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { isActive } = await req.json();

    const coupon = await prisma.coupons.update({
      where: { id },
      data: { is_active: isActive },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: decoded.userId,
        action: isActive ? 'activate_coupon' : 'deactivate_coupon',
        metadata: JSON.stringify({
          couponId: coupon.id,
          code: coupon.code,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      message: `Coupon ${isActive ? 'activated' : 'deactivated'} successfully`,
      coupon,
    });
  } catch (error) {
    console.error('Error updating coupon:', error);
    return NextResponse.json(
      { error: 'Failed to update coupon' },
      { status: 500 }
    );
  }
}

// DELETE - Delete coupon
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    // Check if user is admin
    const admin = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (admin?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const coupon = await prisma.coupons.delete({
      where: { id },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: decoded.userId,
        action: 'delete_coupon',
        metadata: JSON.stringify({
          couponId: coupon.id,
          code: coupon.code,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Coupon deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting coupon:', error);
    return NextResponse.json(
      { error: 'Failed to delete coupon' },
      { status: 500 }
    );
  }
}
