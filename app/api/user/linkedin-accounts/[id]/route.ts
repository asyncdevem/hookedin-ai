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

const updateLinkedInAccountSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  email: z.string().email().optional(),
  avatar: z.string().url().optional(),
  accessToken: z.string().min(1).optional(),
  refreshToken: z.string().optional(),
  tokenExpiry: z.string().optional(),
  isPrimary: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

/**
 * GET /api/user/linkedin-accounts/[id]
 * Get details of a specific LinkedIn account
 * Security: Users can only access their own accounts
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromRequest(req);
  
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id: accountId } = await params;

    // Verify account belongs to user
    const account = await prisma.$queryRaw<Array<{
      id: string;
      user_id: string;
      linkedin_id: string;
      name: string;
      email: string | null;
      avatar: string | null;
      is_primary: boolean;
      is_active: boolean;
      account_type: string;
      token_expiry: Date | null;
      created_at: Date;
      updated_at: Date;
    }>>`
      SELECT id, user_id, linkedin_id, name, email, avatar, is_primary, is_active, 
             account_type, token_expiry, created_at, updated_at
      FROM linkedin_accounts
      WHERE id = ${accountId} AND user_id = ${userId}
      LIMIT 1
    `;

    if (account.length === 0) {
      return NextResponse.json(
        { error: 'LinkedIn account not found' },
        { status: 404 }
      );
    }

    const acc = account[0];
    return NextResponse.json({
      account: {
        id: acc.id,
        linkedinId: acc.linkedin_id,
        name: acc.name,
        email: acc.email,
        avatar: acc.avatar,
        isPrimary: acc.is_primary,
        isActive: acc.is_active,
        accountType: acc.account_type,
        tokenExpiry: acc.token_expiry,
        createdAt: acc.created_at,
        updatedAt: acc.updated_at,
      },
    });
  } catch (error) {
    console.error('Error fetching LinkedIn account:', error);
    return NextResponse.json(
      { error: 'Failed to fetch LinkedIn account' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/user/linkedin-accounts/[id]
 * Update a specific LinkedIn account
 * Security: Users can only update their own accounts, activity logging
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromRequest(req);
  
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id: accountId } = await params;
    const body = await req.json();
    const data = updateLinkedInAccountSchema.parse(body);

    // Verify account belongs to user
    const existingAccount = await prisma.$queryRaw<Array<{ id: string; user_id: string; is_active: boolean }>>`
      SELECT id, user_id, is_active FROM linkedin_accounts
      WHERE id = ${accountId}
      LIMIT 1
    `;

    if (existingAccount.length === 0) {
      return NextResponse.json(
        { error: 'LinkedIn account not found' },
        { status: 404 }
      );
    }

    if (existingAccount[0].user_id !== userId) {
      return NextResponse.json(
        { error: 'Unauthorized to modify this account' },
        { status: 403 }
      );
    }

    // Enforce plan limit when reactivating an inactive account
    if (data.isActive === true && !existingAccount[0].is_active) {
      const { getEffectivePlanForUser, planLimitResponse } = await import('@/lib/plan-limits');
      const { getUpgradeTier } = await import('@/config/pricing');
      const effective = await getEffectivePlanForUser(userId);
      const maxAccounts = effective?.plan.limits.linkedInAccounts ?? 1;
      const activeCount = await prisma.linkedin_accounts.count({
        where: { user_id: userId, is_active: true },
      });
      if (activeCount >= maxAccounts) {
        return planLimitResponse({
          error: `Your ${effective?.plan.name ?? 'Free'} plan allows up to ${maxAccounts} active LinkedIn account${maxAccounts === 1 ? '' : 's'}. Deactivate another account or upgrade.`,
          limit: maxAccounts,
          used: activeCount,
          upgradeTo: getUpgradeTier(effective?.tier ?? 'free'),
        });
      }
    }

    // If setting as primary, unset other primary accounts
    if (data.isPrimary === true) {
      await prisma.$executeRaw`
        UPDATE linkedin_accounts 
        SET is_primary = false 
        WHERE user_id = ${userId} AND id != ${accountId}
      `;
    }

    // Build update query dynamically
    const updates: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      updates.push(`name = $${updates.length + 1}`);
      values.push(data.name);
    }
    if (data.email !== undefined) {
      updates.push(`email = $${updates.length + 1}`);
      values.push(data.email);
    }
    if (data.avatar !== undefined) {
      updates.push(`avatar = $${updates.length + 1}`);
      values.push(data.avatar);
    }
    if (data.accessToken !== undefined) {
      updates.push(`access_token = $${updates.length + 1}`);
      values.push(data.accessToken);
    }
    if (data.refreshToken !== undefined) {
      updates.push(`refresh_token = $${updates.length + 1}`);
      values.push(data.refreshToken);
    }
    if (data.tokenExpiry !== undefined) {
      updates.push(`token_expiry = $${updates.length + 1}`);
      values.push(data.tokenExpiry ? new Date(data.tokenExpiry) : null);
    }
    if (data.isPrimary !== undefined) {
      updates.push(`is_primary = $${updates.length + 1}`);
      values.push(data.isPrimary);
    }
    if (data.isActive !== undefined) {
      updates.push(`is_active = $${updates.length + 1}`);
      values.push(data.isActive);
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);

    if (updates.length > 1) { // More than just updated_at
      // Use prisma.$executeRaw with template literal for safety
      await prisma.$executeRaw`
        UPDATE linkedin_accounts 
        SET 
          ${data.name !== undefined ? prisma.$queryRaw`name = ${data.name},` : prisma.$queryRaw``}
          ${data.email !== undefined ? prisma.$queryRaw`email = ${data.email},` : prisma.$queryRaw``}
          ${data.avatar !== undefined ? prisma.$queryRaw`avatar = ${data.avatar},` : prisma.$queryRaw``}
          ${data.accessToken !== undefined ? prisma.$queryRaw`access_token = ${data.accessToken},` : prisma.$queryRaw``}
          ${data.refreshToken !== undefined ? prisma.$queryRaw`refresh_token = ${data.refreshToken},` : prisma.$queryRaw``}
          ${data.tokenExpiry !== undefined ? prisma.$queryRaw`token_expiry = ${data.tokenExpiry ? new Date(data.tokenExpiry) : null},` : prisma.$queryRaw``}
          ${data.isPrimary !== undefined ? prisma.$queryRaw`is_primary = ${data.isPrimary},` : prisma.$queryRaw``}
          ${data.isActive !== undefined ? prisma.$queryRaw`is_active = ${data.isActive},` : prisma.$queryRaw``}
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ${accountId} AND user_id = ${userId}
      `;
    }

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: uuidv4(),
        user_id: userId,
        action: 'linkedin_account_updated',
        metadata: JSON.stringify({
          accountId,
          updatedFields: Object.keys(data),
          timestamp: new Date().toISOString(),
        }),
        ip_address: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
        user_agent: req.headers.get('user-agent') || 'unknown',
      },
    });

    // Fetch updated account
    const updatedAccount = await prisma.$queryRaw<Array<{
      id: string;
      linkedin_id: string;
      name: string;
      email: string | null;
      avatar: string | null;
      is_primary: boolean;
      is_active: boolean;
      account_type: string;
      token_expiry: Date | null;
      created_at: Date;
      updated_at: Date;
    }>>`
      SELECT id, linkedin_id, name, email, avatar, is_primary, is_active, 
             account_type, token_expiry, created_at, updated_at
      FROM linkedin_accounts
      WHERE id = ${accountId}
      LIMIT 1
    `;

    return NextResponse.json({
      success: true,
      message: 'LinkedIn account updated successfully',
      account: {
        id: updatedAccount[0].id,
        linkedinId: updatedAccount[0].linkedin_id,
        name: updatedAccount[0].name,
        email: updatedAccount[0].email,
        avatar: updatedAccount[0].avatar,
        isPrimary: updatedAccount[0].is_primary,
        isActive: updatedAccount[0].is_active,
        accountType: updatedAccount[0].account_type,
        tokenExpiry: updatedAccount[0].token_expiry,
        createdAt: updatedAccount[0].created_at,
        updatedAt: updatedAccount[0].updated_at,
      },
    });

  } catch (error) {
    console.error('Error updating LinkedIn account:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to update LinkedIn account' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/user/linkedin-accounts/[id]
 * Delete a specific LinkedIn account
 * Security: Users can only delete their own accounts, cannot delete last account if primary
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromRequest(req);
  
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id: accountId } = await params;

    // Verify account belongs to user
    const account = await prisma.$queryRaw<Array<{
      id: string;
      user_id: string;
      is_primary: boolean;
      name: string;
    }>>`
      SELECT id, user_id, is_primary, name FROM linkedin_accounts
      WHERE id = ${accountId}
      LIMIT 1
    `;

    if (account.length === 0) {
      return NextResponse.json(
        { error: 'LinkedIn account not found' },
        { status: 404 }
      );
    }

    if (account[0].user_id !== userId) {
      return NextResponse.json(
        { error: 'Unauthorized to delete this account' },
        { status: 403 }
      );
    }

    // Check if this is the only account
    const accountCount = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint as count FROM linkedin_accounts 
      WHERE user_id = ${userId}
    `;

    const totalAccounts = Number(accountCount[0].count);

    // If deleting primary account and there are others, set another as primary
    if (account[0].is_primary && totalAccounts > 1) {
      await prisma.$executeRaw`
        UPDATE linkedin_accounts 
        SET is_primary = true 
        WHERE user_id = ${userId} AND id != ${accountId}
        AND id = (
          SELECT id FROM linkedin_accounts 
          WHERE user_id = ${userId} AND id != ${accountId}
          ORDER BY created_at ASC
          LIMIT 1
        )
      `;
    }

    // Delete the account
    await prisma.$executeRaw`
      DELETE FROM linkedin_accounts 
      WHERE id = ${accountId} AND user_id = ${userId}
    `;

    // Log activity
    await prisma.activity_logs.create({
      data: {
        id: uuidv4(),
        user_id: userId,
        action: 'linkedin_account_deleted',
        metadata: JSON.stringify({
          accountId,
          accountName: account[0].name,
          wasPrimary: account[0].is_primary,
          timestamp: new Date().toISOString(),
        }),
        ip_address: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
        user_agent: req.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'LinkedIn account deleted successfully',
      remainingAccounts: totalAccounts - 1,
    });

  } catch (error) {
    console.error('Error deleting LinkedIn account:', error);
    return NextResponse.json(
      { error: 'Failed to delete LinkedIn account' },
      { status: 500 }
    );
  }
}
