import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

// Get payment proof image
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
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
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const paymentProof = await prisma.paymentProof.findUnique({
      where: { id },
      select: {
        proofImage: true,
        imageType: true,
      },
    });

    if (!paymentProof) {
      return NextResponse.json({ error: 'Payment proof not found' }, { status: 404 });
    }

    return new NextResponse(paymentProof.proofImage, {
      headers: {
        'Content-Type': paymentProof.imageType,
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
    const admin = await prisma.user.findUnique({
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

    const paymentProof = await prisma.paymentProof.findUnique({
      where: { id },
      include: { user: true },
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
    const updatedProof = await prisma.paymentProof.update({
      where: { id },
      data: {
        status: action === 'approve' ? 'approved' : 'rejected',
        adminComment: comment,
        reviewedBy: decoded.userId,
        reviewedAt: new Date(),
      },
    });

    // If approved, upgrade user to Pro
    if (action === 'approve') {
      const subscriptionEndsAt = new Date();
      subscriptionEndsAt.setMonth(subscriptionEndsAt.getMonth() + 1); // 1 month subscription

      await prisma.user.update({
        where: { id: paymentProof.userId },
        data: {
          subscriptionTier: 'pro',
          subscriptionStatus: 'active',
          subscriptionEndsAt,
        },
      });

      // Log activity
      await prisma.activityLog.create({
        data: {
          userId: paymentProof.userId,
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
