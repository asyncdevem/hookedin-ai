import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { getPlanById } from '@/config/pricing';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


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
    const coupon = await prisma.coupons.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        coupon_usages: true,
      },
    });

    if (!coupon) {
      return NextResponse.json(
        { error: 'Invalid coupon code' },
        { status: 404 }
      );
    }

    // Check if coupon is active
    if (!coupon.is_active) {
      return NextResponse.json(
        { error: 'This coupon is no longer active' },
        { status: 400 }
      );
    }

    // Check if coupon has expired
    if (coupon.expires_at && new Date() > coupon.expires_at) {
      return NextResponse.json(
        { error: 'This coupon has expired' },
        { status: 400 }
      );
    }

    // Check if max uses reached
    if (coupon.max_uses && coupon.used_count >= coupon.max_uses) {
      return NextResponse.json(
        { error: 'This coupon has reached its maximum usage limit' },
        { status: 400 }
      );
    }

    // Check if user already used this coupon
    const existingUsage = await prisma.coupon_usages.findUnique({
      where: {
        coupon_id_user_id: {
          coupon_id: coupon.id,
          user_id: decoded.userId,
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
    const credits = typeof tierConfig?.monthlyCredits === 'number' 
      ? tierConfig.monthlyCredits 
      : tierConfig?.monthlyCredits === 'unlimited' 
        ? 999999 // Large number for unlimited
        : 0;

    // Calculate subscription end date
    const now = new Date();
    const subscriptionEndDate = new Date(now);
    subscriptionEndDate.setMonth(subscriptionEndDate.getMonth() + coupon.duration_months);

    // Apply coupon - grant access
    const user = await prisma.users.update({
      where: { id: decoded.userId },
      data: {
        subscription_tier: coupon.tier,
        subscription_status: 'active',
        subscription_start_date: now,
        subscription_end_date: subscriptionEndDate,
        credits_remaining: credits,
        credits_total: credits,
        credits_reset_date: subscriptionEndDate,
        used_coupon_code: coupon.code,
      },
    });

    // Record coupon usage
    await prisma.coupon_usages.create({
      data: {
        id: crypto.randomUUID(),
        coupon_id: coupon.id,
        user_id: decoded.userId,
      },
    });

    // Increment used count
    await prisma.coupons.update({
      where: { id: coupon.id },
      data: {
        used_count: {
          increment: 1,
        },
      },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: decoded.userId,
        action: 'redeem_coupon',
        metadata: JSON.stringify({
          couponCode: coupon.code,
          tier: coupon.tier,
          durationMonths: coupon.duration_months,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      message: `Coupon redeemed successfully! You now have ${coupon.duration_months} month(s) of ${coupon.tier} access.`,
      subscription: {
        tier: user.subscription_tier,
        status: user.subscription_status,
        endsAt: user.subscription_end_date,
        credits: user.credits_remaining,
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

