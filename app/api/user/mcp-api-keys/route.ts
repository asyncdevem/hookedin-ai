import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import {
  createMcpApiKey,
  listUserApiKeys,
  revokeApiKey,
  deleteApiKey,
} from '@/lib/mcp-api-keys';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

/**
 * GET /api/user/mcp-api-keys
 * List all MCP API keys for the authenticated user
 */
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.replace(/^Bearer\s+/i, '');
    const payload = verifyToken(token);

    if (!payload?.userId) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const keys = await listUserApiKeys(payload.userId);

    // Transform snake_case to camelCase for frontend
    const transformedKeys = keys.map(key => ({
      id: key.id,
      keyName: key.key_name,
      keyPrefix: key.key_prefix,
      lastUsedAt: key.last_used_at,
      expiresAt: key.expires_at,
      isActive: key.is_active,
      createdAt: key.created_at,
      updatedAt: key.updated_at,
    }));

    return NextResponse.json({ apiKeys: transformedKeys });
  } catch (error: any) {
    console.error('Error listing MCP API keys:', error);
    return NextResponse.json(
      { error: 'Failed to list API keys', details: error?.message },
      { status: 500 }
    );
  }
}

/**
 * POST /api/user/mcp-api-keys
 * Create a new MCP API key
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.replace(/^Bearer\s+/i, '');
    const payload = verifyToken(token);

    if (!payload?.userId) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const body = await req.json();
    const { name, expiresInDays } = body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json(
        { error: 'Key name is required and must be a non-empty string' },
        { status: 400 }
      );
    }

    if (name.length > 100) {
      return NextResponse.json(
        { error: 'Key name must be less than 100 characters' },
        { status: 400 }
      );
    }

    // Validate expiresInDays if provided
    let validExpiresInDays: number | undefined;
    if (expiresInDays !== undefined && expiresInDays !== null) {
      const parsed = parseInt(expiresInDays, 10);
      if (isNaN(parsed) || parsed < 1 || parsed > 365) {
        return NextResponse.json(
          { error: 'expiresInDays must be between 1 and 365' },
          { status: 400 }
        );
      }
      validExpiresInDays = parsed;
    }

    const result = await createMcpApiKey(
      payload.userId,
      name.trim(),
      validExpiresInDays
    );

    return NextResponse.json({
      success: true,
      apiKey: {
        id: result.id,
        key: result.key, // Only returned once!
        key_prefix: result.prefix,
        name: result.keyName,
      },
      message: 'API key created successfully. Save it now - you won\'t be able to see it again!',
    });
  } catch (error: any) {
    console.error('Error creating MCP API key:', error);
    return NextResponse.json(
      { error: 'Failed to create API key', details: error?.message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/user/mcp-api-keys
 * Revoke or delete an API key
 */
export async function DELETE(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.replace(/^Bearer\s+/i, '');
    const payload = verifyToken(token);

    if (!payload?.userId) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const keyId = searchParams.get('keyId');
    const permanent = searchParams.get('permanent') === 'true';

    if (!keyId) {
      return NextResponse.json({ error: 'keyId is required' }, { status: 400 });
    }

    // Validate keyId format (UUID)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(keyId)) {
      return NextResponse.json({ error: 'Invalid keyId format' }, { status: 400 });
    }

    let success: boolean;
    if (permanent) {
      success = await deleteApiKey(keyId, payload.userId);
    } else {
      success = await revokeApiKey(keyId, payload.userId);
    }

    if (!success) {
      return NextResponse.json(
        { error: 'API key not found or you do not have permission to modify it' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: permanent ? 'API key deleted permanently' : 'API key revoked successfully',
    });
  } catch (error: any) {
    console.error('Error deleting/revoking MCP API key:', error);
    return NextResponse.json(
      { error: 'Failed to modify API key', details: error?.message },
      { status: 500 }
    );
  }
}
