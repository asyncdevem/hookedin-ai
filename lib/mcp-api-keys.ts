import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';

/**
 * Generate a secure API key with the format: hkin_<random_string>
 * Returns both the plain key (to show user once) and the prefix for display
 */
export function generateApiKey(): { key: string; prefix: string } {
  // Generate 32 random bytes and encode as base64url (43 chars)
  const randomBytes = crypto.randomBytes(32);
  const randomString = randomBytes.toString('base64url');
  
  // Format: hkin_<random_string>
  const key = `hkin_${randomString}`;
  
  // Prefix is first 12 chars for display (e.g., "hkin_abc123...")
  const prefix = key.substring(0, 12);
  
  return { key, prefix };
}

/**
 * Hash an API key using bcrypt for secure storage
 */
export async function hashApiKey(key: string): Promise<string> {
  return bcrypt.hash(key, 10);
}

/**
 * Verify a plain API key against a stored hash
 */
export async function verifyApiKey(key: string, hash: string): Promise<boolean> {
  return bcrypt.compare(key, hash);
}

/**
 * Create a new API key for a user
 */
export async function createMcpApiKey(
  userId: string,
  keyName: string,
  expiresInDays?: number
): Promise<{ id: string; key: string; prefix: string; keyName: string }> {
  const { key, prefix } = generateApiKey();
  const keyHash = await hashApiKey(key);
  
  const expiresAt = expiresInDays
    ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
    : null;
  
  const apiKey = await prisma.mcp_api_keys.create({
    data: {
      id: crypto.randomUUID(),
      user_id: userId,
      key_name: keyName,
      key_hash: keyHash,
      key_prefix: prefix,
      expires_at: expiresAt,
      is_active: true,
      updated_at: new Date(),
    },
  });
  
  // Return the plain key only once (never stored)
  return {
    id: apiKey.id,
    key, // Plain key - show to user immediately
    prefix,
    keyName: apiKey.key_name,
  };
}

/**
 * Authenticate a user by API key
 * Returns userId if valid, null if invalid
 */
export async function authenticateApiKey(key: string): Promise<string | null> {
  // Extract prefix from the key
  if (!key.startsWith('hkin_')) {
    return null;
  }
  
  const prefix = key.substring(0, 12);
  
  // Find all active keys with this prefix
  const apiKeys = await prisma.mcp_api_keys.findMany({
    where: {
      key_prefix: prefix,
      is_active: true,
    },
    select: {
      id: true,
      user_id: true,
      key_hash: true,
      expires_at: true,
    },
  });
  
  // Try to verify against each matching key
  for (const apiKey of apiKeys) {
    // Check if expired
    if (apiKey.expires_at && apiKey.expires_at < new Date()) {
      continue;
    }
    
    // Verify the key
    const isValid = await verifyApiKey(key, apiKey.key_hash);
    if (isValid) {
      // Update last_used_at
      await prisma.mcp_api_keys.update({
        where: { id: apiKey.id },
        data: { last_used_at: new Date() },
      });
      
      return apiKey.user_id;
    }
  }
  
  return null;
}

/**
 * List all API keys for a user (without revealing the actual keys)
 */
export async function listUserApiKeys(userId: string) {
  const keys = await prisma.mcp_api_keys.findMany({
    where: { user_id: userId },
    orderBy: [
      { is_active: 'desc' }, // Active keys first
      { created_at: 'desc' } // Then by creation date
    ],
    select: {
      id: true,
      key_name: true,
      key_prefix: true,
      last_used_at: true,
      expires_at: true,
      is_active: true,
      created_at: true,
      updated_at: true,
    },
  });
  
  return keys;
}

/**
 * Revoke (deactivate) an API key
 */
export async function revokeApiKey(keyId: string, userId: string): Promise<boolean> {
  const result = await prisma.mcp_api_keys.updateMany({
    where: {
      id: keyId,
      user_id: userId, // Ensure user owns the key
    },
    data: {
      is_active: false,
      updated_at: new Date(),
    },
  });
  
  return result.count > 0;
}

/**
 * Delete an API key permanently
 */
export async function deleteApiKey(keyId: string, userId: string): Promise<boolean> {
  const result = await prisma.mcp_api_keys.deleteMany({
    where: {
      id: keyId,
      user_id: userId, // Ensure user owns the key
    },
  });
  
  return result.count > 0;
}

/**
 * Check if an API key is valid (active and not expired)
 */
export async function isApiKeyValid(keyId: string): Promise<boolean> {
  const apiKey = await prisma.mcp_api_keys.findUnique({
    where: { id: keyId },
    select: {
      is_active: true,
      expires_at: true,
    },
  });
  
  if (!apiKey || !apiKey.is_active) {
    return false;
  }
  
  if (apiKey.expires_at && apiKey.expires_at < new Date()) {
    return false;
  }
  
  return true;
}
