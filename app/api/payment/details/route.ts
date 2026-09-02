import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


/**
 * GET /api/payment/details
 * Fetch active payment settings for users (public endpoint for authenticated users)
 */
export async function GET(req: NextRequest) {
  try {
    const settings = await prisma.payment_settings.findFirst({
      where: { is_active: true },
      orderBy: { created_at: 'desc' },
      select: {
        bank_name: true,
        account_holder_name: true,
        iban: true,
        swift_bic: true,
        account_number: true,
        routing_number: true,
        country: true,
        currency: true,
        paypal_email: true,
        upi_id: true,
        additional_info: true,
      },
    });

    if (!settings) {
      return NextResponse.json({
        available: false,
        message: 'Payment details not configured yet. Please contact support.',
      });
    }

    return NextResponse.json({
      available: true,
      settings,
    });
  } catch (error) {
    console.error('Error fetching payment details:', error);
    return NextResponse.json(
      { error: 'Failed to fetch payment details' },
      { status: 500 }
    );
  }
}

