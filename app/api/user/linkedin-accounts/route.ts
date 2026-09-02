import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { v4 as uuidv4 } from 'uuid';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

const addLinkedInAccountSchema = z.object({
  linkedinId: z.string().min(1, 'LinkedIn ID is required'),
  name: z.string().min(1, 'Name is required'),
  email: z.string().email().optional(),
  avatar: z.string().url().optional(),
  accessToken: z.string().min(1, 'Access token is required'),
  refreshToken: z.string().optional(),
  tokenExpiry: z.string().optional(),
  accountType: z.enum(['personal', 'organization']).default('personal'),
  isPrimary: z.boolean().default(false),
});

/**
 * GET /api/user/linkedin-accounts
 * Retrieve all LinkedIn accounts for the authenticated user
 * Security: Authenticated users only, returns only their own accounts
 */
export async function GET(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Get user's subscription tier
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        subscription_tier: true,
        trial_ends_at: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Get account limit for user's tier
    const tierLimit = await prisma.$queryRaw<Array<{ max_accounts: number }>>`
      SELECT max_accounts FROM linkedin_account_limits 
      WHERE tier = ${user.subscription_tier}
      LIMIT 1
    `;

    const maxAccounts = tierLimit.length > 0 ? tierLimit[0].max_accounts : 1;

    // Get user's LinkedIn accounts
    const accounts = await prisma.$queryRaw<Array<{
      id: string;
      linkedin_id: string;
      name: string;
      email: string | null;
      avatar: string | null;
      is_primary: boolean;
      is_active: boolean;
      account_type: string;
      created_at: Date;
    }>>`
      SELECT id, linkedin_id, name, email, avatar, is_primary, is_active, account_type, created_at
      FROM linkedin_accounts
      WHERE user_id = ${userId}
      ORDER BY is_primary DESC, created_at DESC
    `;

    return NextResponse.json({
      accounts: accounts.map(acc => ({
        id: acc.id,
        linkedinId: acc.linkedin_id,
        name: acc.name,
        email: acc.email,
        avatar: acc.avatar,
        isPrimary: acc.is_primary,
        isActive: acc.is_active,
        accountType: acc.account_type,
        createdAt: acc.created_at,
      })),
      limit: {
        current: accounts.length,
        max: maxAccounts,
        tier: user.subscription_tier,
        canAddMore: accounts.length < maxAccounts,
      },
    });
  } catch (error) {
    console.error('Error fetching LinkedIn accounts:', error);
    return NextResponse.json(
      { error: 'Failed to fetch LinkedIn accounts' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/user/linkedin-accounts
 * Add a new LinkedIn account for the authenticated user
 * Security: Tier-based limits, duplicate prevention, activity logging
 */
export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const data = addLinkedInAccountSchema.parse(body);

    // Get user's subscription tier
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        subscription_tier: true,
        email: true,
        name: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check tier-based account limit
    const tierLimit = await prisma.$queryRaw<Array<{ max_accounts: number }>>`
      SELECT max_accounts FROM linkedin_account_limits 
      WHERE tier = ${user.subscription_tier}
      LIMIT 1
    `;

    const maxAccounts = tierLimit.length > 0 ? tierLimit[0].max_accounts : 1;

    // Count existing accounts
    const existingAccounts = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint as count FROM linkedin_accounts 
      WHERE user_id = ${userId}
    `;

    const currentCount = Number(existingAccounts[0].count);

    if (currentCount >= maxAccounts) {
      return NextResponse.json(
        {
          error: 'Account limit reached',
          message: `Your ${user.subscription_tier} plan allows a maximum of ${maxAccounts} LinkedIn account(s). Please upgrade to add more.`,
          limit: {
            current: currentCount,
            max: maxAccounts,
            tier: user.subscription_tier,
          },
        },
        { status: 403 }
      );
    }

    // Check if account already exists
    const duplicate = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM linkedin_accounts 
      WHERE user_id = ${userId} AND linkedin_id = ${data.linkedinId}
      LIMIT 1
    `;

    if (duplicate.length > 0) {
      return NextResponse.json(
        { error: 'This LinkedIn account is already connected' },
        { status: 409 }
      );
    }

    // If this is the first account or isPrimary is true, set as primary
    const shouldBePrimary = currentCount === 0 || data.isPrimary;

    // If setting as primary, unset other primary accounts
    if (shouldBePrimary) {
      await prisma.$executeRaw`
        UPDATE linkedin_accounts 
        SET is_primary = false 
        WHERE user_id = ${userId}
      `;
    }

    // Insert new account
    const accountId = uuidv4();
    const tokenExpiry = data.tokenExpiry ? new Date(data.tokenExpiry) : null;

    await prisma.$executeRaw`
      INSERT INTO linkedin_accounts (
        id, user_id, linkedin_id, name, email, avatar, 
        access_token, refresh_token, token_expiry, 
        is_primary, is_active, account_type, created_at, updated_at
      ) VALUES (
        ${accountId}, ${userId}, ${data.linkedinId}, ${data.name}, 
        ${data.email || null}, ${data.avatar || null},
        ${data.accessToken}, ${data.refreshToken || null}, ${tokenExpiry},
        ${shouldBePrimary}, true, ${data.accountType}, 
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `;

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: uuidv4(),
        user_id: userId,
        action: 'linkedin_account_added',
        metadata: JSON.stringify({
          accountId,
          linkedinId: data.linkedinId,
          accountType: data.accountType,
          isPrimary: shouldBePrimary,
          timestamp: new Date().toISOString(),
        }),
        ip_address: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
        user_agent: req.headers.get('user-agent') || 'unknown',
      },
    });

    // Fetch the newly created account
    const newAccount = await prisma.$queryRaw<Array<{
      id: string;
      linkedin_id: string;
      name: string;
      email: string | null;
      avatar: string | null;
      is_primary: boolean;
      is_active: boolean;
      account_type: string;
      created_at: Date;
    }>>`
      SELECT id, linkedin_id, name, email, avatar, is_primary, is_active, account_type, created_at
      FROM linkedin_accounts
      WHERE id = ${accountId}
      LIMIT 1
    `;

    return NextResponse.json({
      success: true,
      message: 'LinkedIn account added successfully',
      account: {
        id: newAccount[0].id,
        linkedinId: newAccount[0].linkedin_id,
        name: newAccount[0].name,
        email: newAccount[0].email,
        avatar: newAccount[0].avatar,
        isPrimary: newAccount[0].is_primary,
        isActive: newAccount[0].is_active,
        accountType: newAccount[0].account_type,
        createdAt: newAccount[0].created_at,
      },
      limit: {
        current: currentCount + 1,
        max: maxAccounts,
        tier: user.subscription_tier,
      },
    }, { status: 201 });

  } catch (error) {
    console.error('Error adding LinkedIn account:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to add LinkedIn account' },
      { status: 500 }
    );
  }
}
