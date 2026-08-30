/**
 * MCP Tools - Draft Management & Multi-Account
 * Complete draft lifecycle management
 */

import { prisma } from '@/lib/prisma';
import { secureMCPOperation, sanitizeInput, MCPSecurityError } from '@/lib/mcp-security';

/**
 * Tool 19: update_draft
 * Edit existing draft
 */
export async function updateDraft(
  userId?: string,
  data?: {
    draftId: string;
    title?: string;
    content?: string;
    postType?: string;
    tone?: string;
  }
) {
  return secureMCPOperation(userId, 'update_draft', async (validatedUserId) => {
    if (!data || !data.draftId) {
      throw new MCPSecurityError('Draft ID is required');
    }

    // Verify ownership
    const existing = await prisma.posts.findFirst({
      where: {
        id: data.draftId,
        user_id: validatedUserId,
      },
    });

    if (!existing) {
      throw new MCPSecurityError('Draft not found or access denied');
    }

    // Build update data
    const updateData: any = {
      updated_at: new Date(),
    };

    if (data.title) {
      updateData.title = sanitizeInput(data.title, 200);
    }

    if (data.content) {
      const sanitizedContent = sanitizeInput(data.content, 5000);
      updateData.raw_content = sanitizedContent;
      updateData.formatted_content = sanitizedContent;
    }

    if (data.postType) {
      updateData.post_type = data.postType;
    }

    if (data.tone) {
      updateData.tone = data.tone;
    }

    // Update draft
    const updated = await prisma.posts.update({
      where: { id: data.draftId },
      data: updateData,
    });

    return {
      success: true,
      draftId: updated.id,
      title: updated.title,
      updatedFields: Object.keys(updateData).filter(k => k !== 'updated_at'),
      message: 'Draft updated successfully',
    };
  });
}

/**
 * Tool 20: list_linkedin_accounts
 * Get all connected LinkedIn accounts with status
 */
export async function listLinkedInAccounts(userId?: string) {
  return secureMCPOperation(userId, 'list_linkedin_accounts', async (validatedUserId) => {
    // Get all accounts
    const accounts = await prisma.linkedin_accounts.findMany({
      where: { user_id: validatedUserId },
      orderBy: [
        { is_primary: 'desc' },
        { created_at: 'desc' },
      ],
      select: {
        id: true,
        linkedin_id: true,
        name: true,
        email: true,
        avatar: true,
        is_primary: true,
        is_active: true,
        account_type: true,
        created_at: true,
        token_expiry: true,
      },
    });

    // Check if tokens are valid
    const now = new Date();
    const accountsWithStatus = accounts.map(account => ({
      id: account.id,
      linkedinId: account.linkedin_id,
      name: account.name,
      email: account.email,
      avatar: account.avatar,
      isPrimary: account.is_primary,
      isActive: account.is_active,
      accountType: account.account_type,
      createdAt: account.created_at,
      tokenStatus: account.token_expiry 
        ? (account.token_expiry > now ? 'valid' : 'expired')
        : 'unknown',
      tokenExpiresAt: account.token_expiry,
    }));

    // Get user's account limit
    const user = await prisma.users.findUnique({
      where: { id: validatedUserId },
      select: { subscription_tier: true },
    });

    const limits: Record<string, number> = {
      free: 1,
      starter: 2,
      pro: 5,
      business: 10,
    };

    const maxAccounts = limits[user?.subscription_tier || 'free'] || 1;

    return {
      accounts: accountsWithStatus,
      totalAccounts: accountsWithStatus.length,
      primaryAccount: accountsWithStatus.find(a => a.isPrimary),
      activeAccounts: accountsWithStatus.filter(a => a.isActive).length,
      limits: {
        current: accountsWithStatus.length,
        max: maxAccounts,
        canAddMore: accountsWithStatus.length < maxAccounts,
        tier: user?.subscription_tier || 'free',
      },
      recommendations: generateAccountRecommendations(accountsWithStatus, maxAccounts),
    };
  });
}

/**
 * Helper: Generate account recommendations
 */
function generateAccountRecommendations(accounts: any[], maxAccounts: number): string[] {
  const recommendations = [];

  // Check for expired tokens
  const expiredCount = accounts.filter(a => a.tokenStatus === 'expired').length;
  if (expiredCount > 0) {
    recommendations.push(`${expiredCount} account(s) have expired tokens. Reconnect them in Settings.`);
  }

  // Check for no primary account
  const hasPrimary = accounts.some(a => a.isPrimary);
  if (!hasPrimary && accounts.length > 0) {
    recommendations.push('No primary account set. Set one as default in Settings.');
  }

  // Check for capacity
  if (accounts.length >= maxAccounts) {
    recommendations.push(`You've reached your account limit (${maxAccounts}). Upgrade for more.`);
  } else if (accounts.length === 0) {
    recommendations.push('Connect your LinkedIn account to start posting.');
  }

  // Check for inactive accounts
  const inactiveCount = accounts.filter(a => !a.isActive).length;
  if (inactiveCount > 0) {
    recommendations.push(`${inactiveCount} account(s) are inactive. Activate or remove them.`);
  }

  return recommendations;
}
