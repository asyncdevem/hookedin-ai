import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { getPlanById } from '@/config/pricing';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const { code } = await req.json();

    if (!code) {
      return NextResponse.json(
        { error: 'Coupon code is required' },
        { status: 400 }
      );
    }

    // Find coupon
    const coupon = await prisma.coupon.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        usages: true,
      },
    });

    if (!coupon) {
      return NextResponse.json(
        { error: 'Invalid coupon code' },
        { status: 404 }
      );
    }

    // Check if coupon is active
    if (!coupon.isActive) {
      return NextResponse.json(
        { error: 'This coupon is no longer active' },
        { status: 400 }
      );
    }

    // Check if coupon has expired
    if (coupon.expiresAt && new Date() > coupon.expiresAt) {
      return NextResponse.json(
        { error: 'This coupon has expired' },
        { status: 400 }
      );
    }

    // Check if max uses reached
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
      return NextResponse.json(
        { error: 'This coupon has reached its maximum usage limit' },
        { status: 400 }
      );
    }

    // Check if user already used this coupon
    const existingUsage = await prisma.couponUsage.findUnique({
      where: {
        couponId_userId: {
          couponId: coupon.id,
          userId: decoded.userId,
        },
      },
    });

    if (existingUsage) {
      return NextResponse.json(
        { error: 'You have already used this coupon' },
        { status: 400 }
      );
    }

    // Get tier credits
    const tierConfig = getPlanById(coupon.tier as any);
    const credits = tierConfig?.credits || 0;

    // Calculate subscription end date
    const now = new Date();
    const subscriptionEndDate = new Date(now);
    subscriptionEndDate.setMonth(subscriptionEndDate.getMonth() + coupon.durationMonths);

    // Apply coupon - grant access
    const user = await prisma.users.update({
      where: { id: decoded.userId },
      data: {
        subscriptionTier: coupon.tier,
        subscriptionStatus: 'active',
        subscriptionStartDate: now,
        subscriptionEndDate,
        creditsRemaining: credits,
        creditsTotal: credits,
        creditsResetDate: subscriptionEndDate,
        usedCouponCode: coupon.code,
      },
    });

    // Record coupon usage
    await prisma.couponUsage.create({
      data: {
        couponId: coupon.id,
        userId: decoded.userId,
      },
    });

    // Increment used count
    await prisma.coupon.update({
      where: { id: coupon.id },
      data: {
        usedCount: {
          increment: 1,
        },
      },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        userId: decoded.userId,
        action: 'redeem_coupon',
        metadata: JSON.stringify({
          couponCode: coupon.code,
          tier: coupon.tier,
          durationMonths: coupon.durationMonths,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      message: `Coupon redeemed successfully! You now have ${coupon.durationMonths} month(s) of ${coupon.tier} access.`,
      subscription: {
        tier: user.subscriptionTier,
        status: user.subscriptionStatus,
        endsAt: user.subscriptionEndDate,
        credits: user.creditsRemaining,
      },
    });
  } catch (error) {
    console.error('Error redeeming coupon:', error);
    return NextResponse.json(
      { error: 'Failed to redeem coupon' },
      { status: 500 }
    );
  }
}

