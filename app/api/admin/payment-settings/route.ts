import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

async function isAdmin(userId: string): Promise<boolean> {
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  return user?.role === 'admin';
}

/**
 * GET /api/admin/payment-settings
 * Fetch payment settings (admin only)
 */
export async function GET(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!(await isAdmin(userId))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const settings = await prisma.paymentSettings.findFirst({
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Error fetching payment settings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch payment settings' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/payment-settings
 * Create or update payment settings (admin only)
 */
export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!(await isAdmin(userId))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const {
      bankName,
      accountHolderName,
      iban,
      swiftBic,
      accountNumber,
      routingNumber,
      country,
      currency,
      paypalEmail,
      upiId,
      additionalInfo,
      isActive,
    } = body;

    // Validate required fields
    if (!bankName || !accountHolderName || !country) {
      return NextResponse.json(
        { error: 'Bank name, account holder name, and country are required' },
        { status: 400 }
      );
    }

    // Check if settings exist
    const existingSettings = await prisma.paymentSettings.findFirst();

    let settings;
    if (existingSettings) {
      // Update existing settings
      settings = await prisma.paymentSettings.update({
        where: { id: existingSettings.id },
        data: {
          bankName,
          accountHolderName,
          iban: iban || null,
          swiftBic: swiftBic || null,
          accountNumber: accountNumber || null,
          routingNumber: routingNumber || null,
          country,
          currency: currency || 'USD',
          paypalEmail: paypalEmail || null,
          upiId: upiId || null,
          additionalInfo: additionalInfo || null,
          isActive: isActive !== undefined ? isActive : true,
        },
      });
    } else {
      // Create new settings
      settings = await prisma.paymentSettings.create({
        data: {
          bankName,
          accountHolderName,
          iban: iban || null,
          swiftBic: swiftBic || null,
          accountNumber: accountNumber || null,
          routingNumber: routingNumber || null,
          country,
          currency: currency || 'USD',
          paypalEmail: paypalEmail || null,
          upiId: upiId || null,
          additionalInfo: additionalInfo || null,
          isActive: isActive !== undefined ? isActive : true,
        },
      });
    }

    // Log the action
    await prisma.activity_logs.create({
      data: {
        userId,
        action: 'payment_settings_updated',
        metadata: `Admin updated payment settings`,
      },
    });

    return NextResponse.json({ 
      success: true,
      settings,
      message: 'Payment settings saved successfully'
    });
  } catch (error) {
    console.error('Error saving payment settings:', error);
    return NextResponse.json(
      { error: 'Failed to save payment settings' },
      { status: 500 }
    );
  }
}

