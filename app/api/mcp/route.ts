import { NextRequest, NextResponse } from 'next/server';
import { HOOKEDIN_MCP_TOOLS, getMCPToolsForUser, handleMCPToolCall, isAdminUser } from '@/lib/mcp';
import { authenticateApiKey } from '@/lib/mcp-api-keys';
import { getPublicAppOrigin, getRequiredMCPScope, hashSecret, verifyAccessToken } from '@/lib/mcp-oauth';
import { prisma } from '@/lib/prisma';
import { checkDistributedRateLimit, checkRateLimit as checkRequestRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { readLimitedBody, RequestBodyTooLargeError } from '@/lib/request-body';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


export async function POST(req: NextRequest) {
  try {
    const requestRateLimit = await checkRequestRateLimit(req, 'mcp');
    if (!requestRateLimit.allowed && requestRateLimit.retryAfter) {
      return createRateLimitResponse(requestRateLimit.retryAfter);
    }

    const authHeader = req.headers.get('authorization');
    const apiKeyHeader = req.headers.get('x-api-key');
    let userId: string | undefined;
    let oauthScopes: string[] | null = null;

    // Try API Key authentication first (X-API-Key header)
    if (apiKeyHeader) {
      const authenticatedUserId = await authenticateApiKey(apiKeyHeader);
      if (authenticatedUserId) {
        userId = authenticatedUserId;
      }
    }

    // Fallback to JWT Bearer token authentication
    if (!userId && authHeader) {
      const token = authHeader.replace(/^Bearer\s+/i, '');
      const oauthPayload = verifyAccessToken(token);
      if (oauthPayload) {
        const grant = await prisma.mcp_oauth_grants.findFirst({
          where: {
            access_token_hash: hashSecret(token),
            client_id: oauthPayload.clientId,
            user_id: oauthPayload.userId,
            revoked_at: null,
            access_expires_at: { gt: new Date() },
          },
          select: { id: true, scopes: true },
        });
        if (
          grant &&
          grant.scopes.length === oauthPayload.scopes.length &&
          grant.scopes.every((scope) => oauthPayload.scopes.includes(scope))
        ) {
          userId = oauthPayload.userId;
          oauthScopes = oauthPayload.scopes;
        }
      }
    }

    if (!userId) {
      const response = NextResponse.json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32001, message: 'Authentication required' },
      }, { status: 401 });
      const origin = getPublicAppOrigin(req);
      response.headers.set('WWW-Authenticate', `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`);
      return response;
    }

    const activeUser = await prisma.users.findUnique({
      where: { id: userId },
      select: { is_active: true },
    });
    if (!activeUser?.is_active) {
      return NextResponse.json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32001, message: 'Authentication required' },
      }, { status: 401 });
    }

    const userRateLimit = await checkDistributedRateLimit(`mcp:${userId}`, 60, 60);
    if (!userRateLimit.allowed && userRateLimit.retryAfter) {
      return createRateLimitResponse(userRateLimit.retryAfter);
    }

    if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Content-Type must be application/json' } }, { status: 415 });
    }
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(await readLimitedBody(req, 8 * 1024 * 1024));
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request body too large' } }, { status: 413 });
      }
      return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON' } }, { status: 400 });
    }
    if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
      return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }, { status: 400 });
    }
    const body = parsedBody as Record<string, unknown>;
    const { jsonrpc, id, method, params } = body;

    if (
      jsonrpc !== '2.0' ||
      typeof method !== 'string' ||
      (id !== undefined && id !== null && typeof id !== 'string' && typeof id !== 'number')
    ) {
      return NextResponse.json({
        jsonrpc: '2.0',
        id: id || null,
        error: { code: -32600, message: 'Invalid Request: jsonrpc must be "2.0"' },
      });
    }

    switch (method) {
      case 'initialize': {
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: {
              tools: {},
              prompts: {},
              resources: {},
            },
            serverInfo: {
              name: 'hookedin-mcp-server',
              version: '1.0.0',
              description: 'HookedIn Model Context Protocol Server for AI Agents to create, format, and publish LinkedIn posts.',
            },
          },
        });
      }

      case 'tools/list': {
        const admin = await isAdminUser(userId);
        const tools = getMCPToolsForUser(admin);
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            tools: oauthScopes
              ? tools.filter((tool) => {
                const requiredScope = getRequiredMCPScope(tool.name);
                return requiredScope !== null && oauthScopes.includes(requiredScope);
              })
              : tools,
          },
        });
      }

      case 'tools/call': {
        const callParams = params && typeof params === 'object' && !Array.isArray(params)
          ? params as Record<string, unknown>
          : {};
        const name = typeof callParams.name === 'string' ? callParams.name : '';
        const rawArgs = callParams.arguments;
        const toolArgs = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
          ? rawArgs as Record<string, unknown>
          : {};
        if (!name) {
          return NextResponse.json({
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: 'Missing tool name' },
          });
        }

        if (oauthScopes) {
          const requiredScope = getRequiredMCPScope(name);
          if (requiredScope && !oauthScopes.includes(requiredScope)) {
            return NextResponse.json({
              jsonrpc: '2.0',
              id,
              error: { code: -32003, message: `Insufficient scope: ${requiredScope}` },
            }, {
              status: 403,
              headers: { 'WWW-Authenticate': `Bearer error="insufficient_scope", scope="${requiredScope}"` },
            });
          }
        }

        const toolResult = await handleMCPToolCall(name, toolArgs, userId, oauthScopes || undefined);

        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: toolResult,
        });
      }

      case 'prompts/list': {
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            prompts: [
              {
                name: 'linkedin_thought_leadership',
                description: 'Generate an authoritative LinkedIn thought leadership post.',
                arguments: [
                  { name: 'topic', description: 'Industry concept or take', required: true },
                ],
              },
            ],
          },
        });
      }

      case 'resources/list': {
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            resources: [],
          },
        });
      }

      default:
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: ${method}` },
        });
    }
  } catch (error: unknown) {
    console.error('MCP request failed:', error);
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32603, message: 'Internal server error' },
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return NextResponse.json({
    name: 'HookedIn Model Context Protocol (MCP) Server',
    status: 'online',
    version: '1.0.0',
    protocol: '2024-11-05',
    endpoints: {
      jsonRpc: '/api/mcp',
      toolsCount: HOOKEDIN_MCP_TOOLS.length,
      tools: HOOKEDIN_MCP_TOOLS.map((t) => t.name),
    },
    documentation: '/mcp',
  });
}

