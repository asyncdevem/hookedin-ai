import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { normalizePeriod, normalizeTier, parseLegacyProofNotes } from '@/lib/billing';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// Get all payment proofs (admin only)
export async function GET(req: NextRequest) {
  try {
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
    const user = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: { role: true },
    });

    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const searchParams = req.nextUrl.searchParams;
    const status = searchParams.get('status') || 'pending';
    const allowedStatuses = ['pending', 'approved', 'rejected', 'all'];
    if (!allowedStatuses.includes(status)) {
      return NextResponse.json({ error: 'Invalid status filter' }, { status: 400 });
    }

    const grouped = await prisma.payment_proofs.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    const counts = { pending: 0, approved: 0, rejected: 0, all: 0 };
    for (const row of grouped) {
      if (row.status in counts) counts[row.status as 'pending' | 'approved' | 'rejected'] = row._count._all;
      counts.all += row._count._all;
    }

    // `summary=1` returns only the counts (used for the admin nav badge).
    if (searchParams.get('summary') === '1') {
      return NextResponse.json({ counts });
    }

    // Select explicit fields so the proof image bytes are not sent with the list.
    const rows = await prisma.payment_proofs.findMany({
      where: status === 'all' ? {} : { status },
      select: {
        id: true,
        amount: true,
        currency: true,
        payment_method: true,
        transaction_id: true,
        notes: true,
        status: true,
        admin_comment: true,
        plan_tier: true,
        billing_period: true,
        reviewed_at: true,
        created_at: true,
        users_payment_proofs_user_idTousers: {
          select: {
            id: true,
            email: true,
            name: true,
            subscription_tier: true,
            subscription_status: true,
          },
        },
        users_payment_proofs_reviewed_byTousers: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    const paymentProofs = rows.map((p) => {
      // Older proofs kept the plan inside notes; surface it as fields.
      const legacy = parseLegacyProofNotes(p.notes);
      return {
      id: p.id,
      amount: p.amount,
      currency: p.currency,
      paymentMethod: p.payment_method,
      transactionId: p.transaction_id,
      notes: p.plan_tier ? p.notes : legacy.note,
      planTier: normalizeTier(p.plan_tier) ?? legacy.tier,
      billingPeriod: normalizePeriod(p.billing_period) ?? legacy.period,
      status: p.status,
      adminComment: p.admin_comment,
      reviewedAt: p.reviewed_at,
      createdAt: p.created_at,
      user: {
        id: p.users_payment_proofs_user_idTousers.id,
        email: p.users_payment_proofs_user_idTousers.email,
        name: p.users_payment_proofs_user_idTousers.name,
        subscriptionTier: p.users_payment_proofs_user_idTousers.subscription_tier,
        subscriptionStatus: p.users_payment_proofs_user_idTousers.subscription_status,
      },
      reviewer: p.users_payment_proofs_reviewed_byTousers,
      };
    });

    return NextResponse.json({ paymentProofs, counts });
  } catch (error) {
    console.error('Get payment proofs error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch payment proofs' },
      { status: 500 }
    );
  }
}

