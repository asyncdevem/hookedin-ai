/**
 * MCP Security & Isolation Layer
 * Ensures strict user data isolation for all MCP operations
 */

import { prisma } from '@/lib/prisma';

/**
 * Security error class for MCP operations
 */
export class MCPSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MCPSecurityError';
  }
}

/**
 * Verify user exists and is active
 */
export async function verifyUserAccess(userId: string): Promise<boolean> {
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: { id: true, is_active: true },
  });

  return user?.is_active === true;
}

/**
 * Verify user owns a specific resource (post, draft, etc.)
 */
export async function verifyResourceOwnership(
  userId: string,
  resourceType: 'post' | 'scheduled_post' | 'linkedin_account',
  resourceId: string
): Promise<boolean> {
  try {
    switch (resourceType) {
      case 'post': {
        const post = await prisma.posts.findFirst({
          where: { id: resourceId, user_id: userId },
          select: { id: true },
        });
        return !!post;
      }

      case 'scheduled_post': {
        const scheduled = await prisma.scheduled_posts.findFirst({
          where: { id: resourceId, user_id: userId },
          select: { id: true },
        });
        return !!scheduled;
      }

      case 'linkedin_account': {
        const account = await prisma.linkedin_accounts.findFirst({
          where: { id: resourceId, user_id: userId },
          select: { id: true },
        });
        return !!account;
      }

      default:
        return false;
    }
  } catch (error) {
    console.error('Error verifying resource ownership:', error);
    return false;
  }
}

/**
 * Sanitize user input to prevent injection attacks
 */
export function sanitizeInput(input: string, maxLength: number = 10000): string {
  if (typeof input !== 'string') {
    throw new MCPSecurityError('Input must be a string');
  }

  if (input.length > maxLength) {
    throw new MCPSecurityError(`Input exceeds maximum length of ${maxLength} characters`);
  }

  // Remove any null bytes
  return input.replace(/\0/g, '');
}

/**
 * Rate limiting check (placeholder for future implementation)
 */
export async function checkRateLimit(
  userId: string,
  operation: string,
  limit: number = 100
): Promise<boolean> {
  // TODO: Implement Redis-based rate limiting
  // For now, return true (no limit)
  return true;
}

/**
 * Audit log for sensitive operations
 */
export async function auditLog(
  userId: string,
  operation: string,
  metadata?: any
): Promise<void> {
  try {
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: userId,
        action: `mcp_${operation}`,
        metadata: metadata ? JSON.stringify(metadata) : null,
        ip_address: null, // Not available in MCP context
        user_agent: 'MCP Client',
      },
    });
  } catch (error) {
    console.error('Failed to create audit log:', error);
    // Don't throw - logging failure shouldn't break operations
  }
}

/**
 * Validate userId format to prevent injection
 */
export function validateUserId(userId: string | undefined): string {
  if (!userId || typeof userId !== 'string') {
    throw new MCPSecurityError('Invalid or missing userId');
  }

  // UUID v4 format validation
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(userId)) {
    throw new MCPSecurityError('Invalid userId format');
  }

  return userId;
}

/**
 * Secure wrapper for MCP tool operations
 */
export async function secureMCPOperation<T>(
  userId: string | undefined,
  operation: string,
  handler: (validatedUserId: string) => Promise<T>,
  options: {
    requireAuth?: boolean;
    auditLog?: boolean;
    checkActive?: boolean;
  } = {}
): Promise<T> {
  const {
    requireAuth = true,
    auditLog: shouldAudit = true,
    checkActive = true,
  } = options;

  // Validate authentication
  if (requireAuth) {
    const validatedUserId = validateUserId(userId);

    // Check if user is active
    if (checkActive) {
      const isActive = await verifyUserAccess(validatedUserId);
      if (!isActive) {
        throw new MCPSecurityError('User account is not active');
      }
    }

    // Audit logging
    if (shouldAudit) {
      await auditLog(validatedUserId, operation);
    }

    // Execute the operation
    return await handler(validatedUserId);
  }

  // For operations that don't require auth (e.g., format_linkedin_post)
  if (!userId) {
    throw new MCPSecurityError('Operation requires authentication');
  }
  
  return await handler(userId);
}
