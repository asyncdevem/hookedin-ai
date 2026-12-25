import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { PRICING_PLANS, getYearlyPriceFromMonthly } from '@/config/pricing';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

// GET - Get current pricing configuration (prices only; limits live in config/pricing.ts)
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(authHeader.substring(7));
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const admin = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (admin?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const dbPricing = await prisma.pricing_config.findMany({
      where: {
        is_active: true,
        tier: { in: ['free', 'pro', 'business'] },
      },
    });

    const pricing = PRICING_PLANS.map((plan) => {
      const db = dbPricing.find((p) => p.tier === plan.id);
      const monthlyPrice = plan.id === 'free' ? 0 : db ? db.price : plan.monthlyPrice;
      return {
        tier: plan.id,
        name: plan.name,
        price: monthlyPrice,
        monthlyPrice,
        yearlyPrice: getYearlyPriceFromMonthly(monthlyPrice),
        defaultPrice: plan.monthlyPrice,
        limits: plan.limits,
        isDefault: !db,
        updatedAt: db ? db.updated_at : null,
      };
    });

    return NextResponse.json({ pricing });
  } catch (error) {
    console.error('Error fetching pricing:', error);
    return NextResponse.json({ error: 'Failed to fetch pricing' }, { status: 500 });
  }
}

// POST - Update monthly prices only (yearly price derives as monthly * 10; limits come from code)
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(authHeader.substring(7));
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const admin = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (admin?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { pricing } = await req.json();
    if (!pricing || !Array.isArray(pricing)) {
      return NextResponse.json({ error: 'Invalid pricing data' }, { status: 400 });
    }

    const validTiers = ['free', 'pro', 'business'] as const;
    for (const item of pricing) {
      if (!validTiers.includes(item.tier)) {
        return NextResponse.json({ error: `Invalid tier: ${item.tier}` }, { status: 400 });
      }
      const priceToStore = item.monthlyPrice !== undefined ? item.monthlyPrice : item.price;
      if (typeof priceToStore !== 'number' || Number.isNaN(priceToStore) || priceToStore < 0) {
        return NextResponse.json({ error: `Invalid price for ${item.tier}` }, { status: 400 });
      }
    }

    const updates = pricing.map((item) => {
      const plan = PRICING_PLANS.find((p) => p.id === item.tier)!;
      const monthlyPrice =
        item.tier === 'free'
          ? 0
          : item.monthlyPrice !== undefined
            ? item.monthlyPrice
            : item.price;
      const yearlyPrice = getYearlyPriceFromMonthly(monthlyPrice);

      return prisma.pricing_config.upsert({
        where: { tier: item.tier },
        create: {
          id: crypto.randomUUID(),
          tier: item.tier,
          price: monthlyPrice,
          credits: plan.limits.aiGenerationsPerMonth,
          monthly_price: monthlyPrice,
          annual_price: yearlyPrice,
          monthly_credits: plan.limits.aiGenerationsPerMonth,
          is_active: true,
          updated_by: decoded.userId,
          created_at: new Date(),
          updated_at: new Date(),
        },
        update: {
          price: monthlyPrice,
          credits: plan.limits.aiGenerationsPerMonth,
          monthly_price: monthlyPrice,
          annual_price: yearlyPrice,
          monthly_credits: plan.limits.aiGenerationsPerMonth,
          is_active: true,
          updated_by: decoded.userId,
          updated_at: new Date(),
        },
      });
    });

    await Promise.all(updates);

    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: decoded.userId,
        action: 'update_pricing',
        metadata: JSON.stringify({ pricing }),
      },
    });

    return NextResponse.json({ success: true, message: 'Pricing updated successfully' });
  } catch (error) {
    console.error('Error updating pricing:', error);
    return NextResponse.json({ error: 'Failed to update pricing' }, { status: 500 });
  }
}

// DELETE - Reset pricing to defaults
export async function DELETE(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(authHeader.substring(7));
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const admin = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (admin?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await prisma.pricing_config.deleteMany({});

    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: decoded.userId,
        action: 'reset_pricing',
        metadata: JSON.stringify({ message: 'Reset to default pricing' }),
      },
    });

    return NextResponse.json({ success: true, message: 'Pricing reset to defaults' });
  } catch (error) {
    console.error('Error resetting pricing:', error);
    return NextResponse.json({ error: 'Failed to reset pricing' }, { status: 500 });
  }
}
