import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { PRICING_PLANS } from '@/config/pricing';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// GET - Get current pricing configuration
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

    // Get pricing from database
    const dbPricing = await prisma.pricing_config.findMany({
      where: { is_active: true },
      orderBy: { tier: 'asc' },
    });

    // Always return every plan, in plan order, with one shape. Database rows
    // override the config defaults.
    const pricing = PRICING_PLANS.map(plan => {
      const db = dbPricing.find(p => p.tier === plan.id);
      const unlimited = plan.monthlyCredits === 'unlimited';
      const defaultCredits = unlimited ? null : (plan.monthlyCredits as number);
      return {
        tier: plan.id,
        name: plan.name,
        price: db ? db.price : plan.monthlyPrice,
        credits: unlimited ? null : db ? db.credits : defaultCredits,
        unlimitedCredits: unlimited,
        defaultPrice: plan.monthlyPrice,
        defaultCredits,
        isDefault: !db,
        updatedAt: db ? db.updated_at : null,
      };
    });

    return NextResponse.json({ pricing });
  } catch (error) {
    console.error('Error fetching pricing:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pricing' },
      { status: 500 }
    );
  }
}

// POST - Update pricing configuration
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

    const { pricing } = await req.json();

    if (!pricing || !Array.isArray(pricing)) {
      return NextResponse.json(
        { error: 'Invalid pricing data' },
        { status: 400 }
      );
    }

    // Validate pricing data
    const validTiers = ['free', 'byok', 'starter', 'pro', 'business'];
    for (const item of pricing) {
      if (!validTiers.includes(item.tier)) {
        return NextResponse.json(
          { error: `Invalid tier: ${item.tier}` },
          { status: 400 }
        );
      }
      
      // For now, we'll store monthly price as 'price' for backward compatibility
      const priceToStore = item.monthlyPrice !== undefined ? item.monthlyPrice : item.price;
      const creditsToStore = item.monthlyCredits !== undefined ? item.monthlyCredits : item.credits;
      
      if (typeof priceToStore !== 'number' || priceToStore < 0) {
        return NextResponse.json(
          { error: `Invalid price for ${item.tier}` },
          { status: 400 }
        );
      }
      
      // Handle unlimited credits for BYOK
      if (item.tier === 'byok' && creditsToStore === 'unlimited') {
        continue; // Skip validation for unlimited
      }
      
      if (typeof creditsToStore !== 'number' || creditsToStore < 0) {
        return NextResponse.json(
          { error: `Invalid credits for ${item.tier}` },
          { status: 400 }
        );
      }
    }

    // Update pricing in database
    const updates = [];
    for (const item of pricing) {
      // For backward compatibility, store monthly price and credits
      const priceToStore = item.monthlyPrice !== undefined ? item.monthlyPrice : item.price;
      const creditsToStore = item.tier === 'byok' && item.monthlyCredits === 'unlimited' 
        ? 999999 // Store large number for unlimited in database
        : (item.monthlyCredits !== undefined ? item.monthlyCredits : item.credits);
      
      const update = prisma.pricing_config.upsert({
        where: { tier: item.tier },
        create: {
          id: crypto.randomUUID(),
          tier: item.tier,
          price: priceToStore,
          credits: creditsToStore,
          updated_by: decoded.userId,
          created_at: new Date(),
          updated_at: new Date(),
        },
        update: {
          price: priceToStore,
          credits: creditsToStore,
          updated_by: decoded.userId,
          updated_at: new Date(),
        },
      });
      updates.push(update);
    }

    await Promise.all(updates);

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: decoded.userId,
        action: 'update_pricing',
        metadata: JSON.stringify({ pricing }),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Pricing updated successfully',
    });
  } catch (error) {
    console.error('Error updating pricing:', error);
    return NextResponse.json(
      { error: 'Failed to update pricing' },
      { status: 500 }
    );
  }
}

// DELETE - Reset pricing to defaults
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

    // Delete all custom pricing
    await prisma.pricing_config.deleteMany({});

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: decoded.userId,
        action: 'reset_pricing',
        metadata: JSON.stringify({ message: 'Reset to default pricing' }),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Pricing reset to defaults',
    });
  } catch (error) {
    console.error('Error resetting pricing:', error);
    return NextResponse.json(
      { error: 'Failed to reset pricing' },
      { status: 500 }
    );
  }
}

