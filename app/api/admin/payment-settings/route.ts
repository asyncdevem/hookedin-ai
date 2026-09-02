import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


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
    const settings = await prisma.payment_settings.findFirst({
      orderBy: { created_at: 'desc' },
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
    const existingSettings = await prisma.payment_settings.findFirst();

    let settings;
    if (existingSettings) {
      // Update existing settings
      settings = await prisma.payment_settings.update({
        where: { id: existingSettings.id },
        data: {
          bank_name: bankName,
          account_holder_name: accountHolderName,
          iban: iban || null,
          swift_bic: swiftBic || null,
          account_number: accountNumber || null,
          routing_number: routingNumber || null,
          country,
          currency: currency || 'USD',
          paypal_email: paypalEmail || null,
          upi_id: upiId || null,
          additional_info: additionalInfo || null,
          is_active: isActive !== undefined ? isActive : true,
          updated_at: new Date(),
        },
      });
    } else {
      // Create new settings
      settings = await prisma.payment_settings.create({
        data: {
          id: crypto.randomUUID(),
          bank_name: bankName,
          account_holder_name: accountHolderName,
          iban: iban || null,
          swift_bic: swiftBic || null,
          account_number: accountNumber || null,
          routing_number: routingNumber || null,
          country,
          currency: currency || 'USD',
          paypal_email: paypalEmail || null,
          upi_id: upiId || null,
          additional_info: additionalInfo || null,
          is_active: isActive !== undefined ? isActive : true,
          created_at: new Date(),
          updated_at: new Date(),
        },
      });
    }

    // Log the action
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: userId,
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

