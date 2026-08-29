import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/payment/details
 * Fetch active payment settings for users (public endpoint for authenticated users)
 */
export async function GET(req: NextRequest) {
  try {
    const settings = await prisma.paymentSettings.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
      select: {
        bankName: true,
        accountHolderName: true,
        iban: true,
        swiftBic: true,
        accountNumber: true,
        routingNumber: true,
        country: true,
        currency: true,
        paypalEmail: true,
        upiId: true,
        additionalInfo: true,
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

