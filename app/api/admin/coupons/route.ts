import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// GET - List all coupons
export async function GET(req: NextRequest) {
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

    // Check if user is admin
    const admin = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (admin?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const coupons = await prisma.coupons.findMany({
      include: {
        users: {
          select: {
            name: true,
            email: true,
          },
        },
        coupon_usages: {
          include: {
            users: {
              select: {
                email: true,
                name: true,
              },
            },
          },
          orderBy: {
            used_at: 'desc',
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    // Transform to camelCase for frontend
    const transformedCoupons = coupons.map(coupon => ({
      id: coupon.id,
      code: coupon.code,
      description: coupon.description,
      tier: coupon.tier,
      durationMonths: coupon.duration_months,
      maxUses: coupon.max_uses,
      usedCount: coupon.used_count,
      isActive: coupon.is_active,
      expiresAt: coupon.expires_at,
      createdAt: coupon.created_at,
      creator: coupon.users ? {
        name: coupon.users.name,
        email: coupon.users.email,
      } : { name: null, email: 'Unknown' },
      usages: (coupon.coupon_usages || []).map(usage => ({
        user: {
          email: usage.users?.email || 'Unknown',
          name: usage.users?.name || null,
        },
        usedAt: usage.used_at,
      })),
    }));

    return NextResponse.json({ coupons: transformedCoupons });
  } catch (error) {
    console.error('Error fetching coupons:', error);
    return NextResponse.json(
      { error: 'Failed to fetch coupons' },
      { status: 500 }
    );
  }
}

// POST - Create new coupon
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

    // Check if user is admin
    const admin = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (admin?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const {
      code,
      description,
      tier,
      durationMonths,
      maxUses,
      expiresAt,
    } = await req.json();

    if (!code || !tier || !durationMonths) {
      return NextResponse.json(
        { error: 'code, tier, and durationMonths are required' },
        { status: 400 }
      );
    }

    // Validate tier (finalized paid plans only)
    const validTiers = ['pro', 'business'];
    if (!validTiers.includes(tier)) {
      return NextResponse.json(
        { error: 'Invalid tier. Choose pro or business.' },
        { status: 400 }
      );
    }

    // Check if code already exists
    const existing = await prisma.coupons.findUnique({
      where: { code: code.toUpperCase() },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'Coupon code already exists' },
        { status: 400 }
      );
    }

    // Create coupon
    const coupon = await prisma.coupons.create({
      data: {
        id: crypto.randomUUID(),
        code: code.toUpperCase(),
        description,
        tier,
        duration_months: parseInt(durationMonths),
        max_uses: maxUses ? parseInt(maxUses) : null,
        expires_at: expiresAt ? new Date(expiresAt) : null,
        created_by: decoded.userId,
        updated_at: new Date(),
      },
      include: {
        users: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: decoded.userId,
        action: 'create_coupon',
        metadata: JSON.stringify({
          couponId: coupon.id,
          code: coupon.code,
          tier,
          durationMonths,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Coupon created successfully',
      coupon,
    });
  } catch (error) {
    console.error('Error creating coupon:', error);
    return NextResponse.json(
      { error: 'Failed to create coupon' },
      { status: 500 }
    );
  }
}

