import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// SECURITY: Schema with UUID validation
const paramsSchema = z.object({
  id: z.string().uuid('Invalid payment proof ID format'),
});

// Get payment proof image
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // SECURITY: Validate UUID format
    const paramValidation = paramsSchema.safeParse({ id });
    if (!paramValidation.success) {
      return NextResponse.json({ 
        error: 'Invalid payment proof ID format',
        details: paramValidation.error.issues 
      }, { status: 400 });
    }
    
    // Verify authentication - support both header and query param for image viewing
    let token: string | null = null;
    
    const authHeader = req.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    } else {
      // Check query parameter for direct image viewing
      token = req.nextUrl.searchParams.get('token');
    }

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    // Check if user is admin
    const user = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const paymentProof = await prisma.payment_proofs.findUnique({
      where: { id },
      select: {
        proof_image: true,
        image_type: true,
      },
    });

    if (!paymentProof) {
      return NextResponse.json({ error: 'Payment proof not found' }, { status: 404 });
    }

    return new NextResponse(paymentProof.proof_image, {
      headers: {
        'Content-Type': paymentProof.image_type,
        'Cache-Control': 'public, max-age=31536000',
      },
    });
  } catch (error) {
    console.error('Get payment proof image error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch payment proof image' },
      { status: 500 }
    );
  }
}

// Approve or reject payment proof
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    // Verify authentication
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

    if (!admin || admin.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { action, comment } = await req.json();

    if (!['approve', 'reject'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    const paymentProof = await prisma.payment_proofs.findUnique({
      where: { id },
      include: { users_payment_proofs_user_idTousers: true },
    });

    if (!paymentProof) {
      return NextResponse.json({ error: 'Payment proof not found' }, { status: 404 });
    }

    if (paymentProof.status !== 'pending') {
      return NextResponse.json(
        { error: 'Payment proof already reviewed' },
        { status: 400 }
      );
    }

    // Update payment proof status
    const updatedProof = await prisma.payment_proofs.update({
      where: { id },
      data: {
        status: action === 'approve' ? 'approved' : 'rejected',
        admin_comment: comment,
        reviewed_by: decoded.userId,
        reviewed_at: new Date(),
      },
    });

    // If approved, upgrade user to Pro
    if (action === 'approve') {
      const subscriptionEndsAt = new Date();
      subscriptionEndsAt.setMonth(subscriptionEndsAt.getMonth() + 1); // 1 month subscription

      await prisma.users.update({
        where: { id: paymentProof.user_id },
        data: {
          subscription_tier: 'pro',
          subscription_status: 'active',
          subscription_ends_at: subscriptionEndsAt,
        },
      });

      // Log activity
      await prisma.activity_logs.create({
        data: {
          id: crypto.randomUUID(),
          user_id: paymentProof.user_id,
          action: 'subscription_activated',
          metadata: JSON.stringify({
            paymentProofId: id,
            amount: paymentProof.amount,
            approvedBy: decoded.userId,
          }),
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: action === 'approve' 
        ? 'Payment approved and user upgraded to Pro' 
        : 'Payment rejected',
      paymentProof: updatedProof,
    });
  } catch (error) {
    console.error('Review payment proof error:', error);
    return NextResponse.json(
      { error: 'Failed to review payment proof' },
      { status: 500 }
    );
  }
}
