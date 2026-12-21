import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { getPricingForTier, UNLIMITED_CREDITS_SENTINEL } from '@/lib/dynamic-pricing';
import {
  BILLING_PERIODS,
  PAID_TIERS,
  PERIOD_MONTHS,
  addMonths,
  normalizePeriod,
  normalizeTier,
  parseLegacyProofNotes,
} from '@/lib/billing';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// SECURITY: Schema with UUID validation
const paramsSchema = z.object({
  id: z.string().uuid('Invalid payment proof ID format'),
});

const reviewSchema = z.object({
  action: z.enum(['approve', 'reject']),
  comment: z.string().trim().max(1000).nullish(),
  // Optional admin override of what the customer selected
  planTier: z.enum(PAID_TIERS).optional(),
  billingPeriod: z.enum(BILLING_PERIODS).optional(),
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
        // Payment proofs are private financial documents: never store in shared caches.
        'Cache-Control': 'private, no-store',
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

    if (!paramsSchema.safeParse({ id }).success) {
      return NextResponse.json({ error: 'Invalid payment proof ID format' }, { status: 400 });
    }

    const body = reviewSchema.safeParse(await req.json());
    if (!body.success) {
      return NextResponse.json({ error: body.error.issues[0]?.message ?? 'Invalid request' }, { status: 400 });
    }
    const { action, comment } = body.data;

    const paymentProof = await prisma.payment_proofs.findUnique({
      where: { id },
      select: {
        id: true,
        user_id: true,
        amount: true,
        status: true,
        notes: true,
        plan_tier: true,
        billing_period: true,
      },
    });

    if (!paymentProof) {
      return NextResponse.json({ error: 'Payment proof not found' }, { status: 404 });
    }

    if (paymentProof.status !== 'pending') {
      return NextResponse.json({ error: 'This payment has already been reviewed' }, { status: 409 });
    }

    if (action === 'reject') {
      const updated = await prisma.payment_proofs.update({
        where: { id },
        data: {
          status: 'rejected',
          admin_comment: comment ?? null,
          reviewed_by: decoded.userId,
          reviewed_at: new Date(),
        },
      });
      return NextResponse.json({ success: true, message: 'Payment rejected', paymentProof: { id: updated.id, status: updated.status } });
    }

    // Plan to activate: admin override > what the customer chose > legacy notes.
    const legacy = parseLegacyProofNotes(paymentProof.notes);
    const tier = body.data.planTier ?? normalizeTier(paymentProof.plan_tier) ?? legacy.tier;
    const period = body.data.billingPeriod ?? normalizePeriod(paymentProof.billing_period) ?? legacy.period;
    if (!tier || !period) {
      return NextResponse.json(
        { error: 'Choose which plan and billing period to activate for this payment.' },
        { status: 400 }
      );
    }

    const plan = await getPricingForTier(tier);
    const credits =
      plan?.monthlyCredits === 'unlimited' ? UNLIMITED_CREDITS_SENTINEL : typeof plan?.monthlyCredits === 'number' ? plan.monthlyCredits : 0;

    const customer = await prisma.users.findUnique({
      where: { id: paymentProof.user_id },
      select: {
        subscription_tier: true,
        subscription_status: true,
        subscription_end_date: true,
        credits_remaining: true,
      },
    });
    if (!customer) {
      return NextResponse.json({ error: 'Customer account no longer exists' }, { status: 404 });
    }

    // Renewing the same active plan extends from the current end date.
    const now = new Date();
    const currentEnd = customer.subscription_end_date ? new Date(customer.subscription_end_date) : null;
    const extendsCurrent =
      customer.subscription_tier === tier && customer.subscription_status === 'active' && !!currentEnd && currentEnd > now;
    const startFrom = extendsCurrent ? currentEnd! : now;
    const endsAt = addMonths(startFrom, PERIOD_MONTHS[period]);

    await prisma.$transaction([
      prisma.payment_proofs.update({
        where: { id },
        data: {
          status: 'approved',
          admin_comment: comment ?? null,
          plan_tier: tier,
          billing_period: period,
          reviewed_by: decoded.userId,
          reviewed_at: now,
        },
      }),
      prisma.users.update({
        where: { id: paymentProof.user_id },
        data: {
          subscription_tier: tier,
          subscription_status: 'active',
          billing_period: period,
          subscription_start_date: extendsCurrent ? undefined : now,
          subscription_end_date: endsAt,
          subscription_ends_at: endsAt,
          trial_ends_at: null,
          // Credits are delivered monthly regardless of billing period; never reduce an existing balance.
          credits_remaining: Math.max(customer.credits_remaining ?? 0, credits),
          credits_total: credits,
          credits_reset_date: addMonths(now, 1),
        },
      }),
      prisma.activity_logs.create({
        data: {
          id: crypto.randomUUID(),
          user_id: paymentProof.user_id,
          action: 'subscription_activated',
          metadata: JSON.stringify({
            paymentProofId: id,
            amount: paymentProof.amount,
            tier,
            billingPeriod: period,
            endsAt,
            approvedBy: decoded.userId,
          }),
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: `Payment approved. ${tier} plan active until ${endsAt.toDateString()}.`,
      paymentProof: { id, status: 'approved', planTier: tier, billingPeriod: period, endsAt },
    });
  } catch (error) {
    console.error('Review payment proof error:', error);
    return NextResponse.json(
      { error: 'Failed to review payment proof' },
      { status: 500 }
    );
  }
}
