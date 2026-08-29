import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { getPlanById } from '@/config/pricing';

// GET - List all users with trial information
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

    // Get users with trial info
    const users = await prisma.users.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        trialEndsAt: true,
        trialGrantedAt: true,
        trialGrantedBy: true,
        usedCouponCode: true,
        createdAt: true,
        trialGranter: {
          select: {
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return NextResponse.json({ users });
  } catch (error) {
    console.error('Error fetching trial users:', error);
    return NextResponse.json(
      { error: 'Failed to fetch users' },
      { status: 500 }
    );
  }
}

// POST - Grant free trial to a user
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

    const { userId, duration, tier } = await req.json();

    if (!userId || !duration || !tier) {
      return NextResponse.json(
        { error: 'userId, duration, and tier are required' },
        { status: 400 }
      );
    }

    // Validate duration
    const validDurations = ['1week', '1month'];
    if (!validDurations.includes(duration)) {
      return NextResponse.json(
        { error: 'Duration must be 1week or 1month' },
        { status: 400 }
      );
    }

    // Validate tier
    const validTiers = ['starter', 'pro', 'business'];
    if (!validTiers.includes(tier)) {
      return NextResponse.json(
        { error: 'Invalid tier' },
        { status: 400 }
      );
    }

    // Calculate trial end date
    const now = new Date();
    const trialEndsAt = new Date(now);
    if (duration === '1week') {
      trialEndsAt.setDate(trialEndsAt.getDate() + 7);
    } else if (duration === '1month') {
      trialEndsAt.setMonth(trialEndsAt.getMonth() + 1);
    }

    // Get tier credits
    const tierConfig = getPlanById(tier);
    const credits = tierConfig?.credits || 0;

    // Grant trial
    const user = await prisma.users.update({
      where: { id: userId },
      data: {
        subscriptionTier: tier,
        subscriptionStatus: 'trial',
        trialEndsAt,
        trialGrantedBy: decoded.userId,
        trialGrantedAt: now,
        creditsRemaining: credits,
        creditsTotal: credits,
        creditsResetDate: trialEndsAt,
        subscriptionStartDate: now,
        subscriptionEndDate: trialEndsAt,
      },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        userId: decoded.userId,
        action: 'grant_trial',
        metadata: JSON.stringify({
          targetUserId: userId,
          duration,
          tier,
          trialEndsAt,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      message: `Trial granted successfully`,
      user: {
        id: user.id,
        email: user.email,
        tier: user.subscriptionTier,
        trialEndsAt: user.trialEndsAt,
      },
    });
  } catch (error) {
    console.error('Error granting trial:', error);
    return NextResponse.json(
      { error: 'Failed to grant trial' },
      { status: 500 }
    );
  }
}

// DELETE - Revoke trial
export async function DELETE(req: NextRequest) {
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

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { error: 'userId is required' },
        { status: 400 }
      );
    }

    // Revoke trial - reset to free tier
    const user = await prisma.users.update({
      where: { id: userId },
      data: {
        subscriptionTier: 'free',
        subscriptionStatus: 'inactive',
        trialEndsAt: null,
        trialGrantedBy: null,
        trialGrantedAt: null,
        creditsRemaining: 10, // Free tier credits
        creditsTotal: 10,
        creditsResetDate: null,
        subscriptionEndDate: null,
      },
    });

    // Log activity
    await prisma.activity_logs.create({
      data: {
        userId: decoded.userId,
        action: 'revoke_trial',
        metadata: JSON.stringify({
          targetUserId: userId,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Trial revoked successfully',
      user: {
        id: user.id,
        email: user.email,
        tier: user.subscriptionTier,
      },
    });
  } catch (error) {
    console.error('Error revoking trial:', error);
    return NextResponse.json(
      { error: 'Failed to revoke trial' },
      { status: 500 }
    );
  }
}

