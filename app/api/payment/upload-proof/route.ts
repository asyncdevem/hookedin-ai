import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { normalizePeriod, normalizeTier } from '@/lib/billing';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


export async function POST(req: NextRequest) {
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

    const formData = await req.formData();
    const amount = parseFloat(formData.get('amount') as string);
    const currency = formData.get('currency') as string || 'USD';
    const paymentMethod = formData.get('paymentMethod') as string;
    const transactionId = formData.get('transactionId') as string || null;
    const notes = formData.get('notes') as string || null;
    const proofImage = formData.get('proofImage') as File;
    const planTier = normalizeTier(formData.get('planTier') as string | null);
    const billingPeriod = normalizePeriod(formData.get('billingPeriod') as string | null);

    // Validation
    if (!planTier) {
      return NextResponse.json({ error: 'Choose the plan you paid for' }, { status: 400 });
    }
    if (!billingPeriod) {
      return NextResponse.json({ error: 'Choose a billing period' }, { status: 400 });
    }
    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Valid amount is required' }, { status: 400 });
    }

    if (!paymentMethod) {
      return NextResponse.json({ error: 'Payment method is required' }, { status: 400 });
    }

    if (!proofImage) {
      return NextResponse.json({ error: 'Payment proof image is required' }, { status: 400 });
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(proofImage.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Only JPEG, PNG, and WebP images are allowed.' },
        { status: 400 }
      );
    }

    // Validate file size (max 5MB)
    if (proofImage.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File size too large. Maximum size is 5MB.' },
        { status: 400 }
      );
    }

    // Convert image to buffer
    const bytes = await proofImage.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Create payment proof record
    const paymentProof = await prisma.payment_proofs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: decoded.userId,
        amount,
        currency,
        payment_method: paymentMethod,
        transaction_id: transactionId,
        notes,
        plan_tier: planTier,
        billing_period: billingPeriod,
        proof_image: buffer,
        image_type: proofImage.type,
        status: 'pending',
        updated_at: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Payment proof uploaded successfully. Awaiting admin approval.',
      paymentProofId: paymentProof.id,
    });
  } catch (error) {
    console.error('Payment proof upload error:', error);
    return NextResponse.json(
      { error: 'Failed to upload payment proof' },
      { status: 500 }
    );
  }
}

// Get user's payment proofs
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

    const paymentProofs = await prisma.payment_proofs.findMany({
      where: { user_id: decoded.userId },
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
      },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json({ paymentProofs });
  } catch (error) {
    console.error('Get payment proofs error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch payment proofs' },
      { status: 500 }
    );
  }
}

