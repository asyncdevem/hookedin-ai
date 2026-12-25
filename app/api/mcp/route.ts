import { NextRequest, NextResponse } from 'next/server';
import { HOOKEDIN_MCP_TOOLS, getMCPToolsForUser, handleMCPToolCall, isAdminUser } from '@/lib/mcp';
import { verifyToken } from '@/lib/auth';
import { authenticateApiKey } from '@/lib/mcp-api-keys';
import { hashSecret, verifyAccessToken } from '@/lib/mcp-oauth';
import { prisma } from '@/lib/prisma';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    const apiKeyHeader = req.headers.get('x-api-key');
    let userId: string | undefined;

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
          select: { id: true },
        });
        if (grant) userId = oauthPayload.userId;
      }
      const payload = oauthPayload ? null : verifyToken(token);
      if (payload?.userId) {
        userId = payload.userId;
      }
    }

    if (!userId) {
      const response = NextResponse.json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32001, message: 'Authentication required' },
      }, { status: 401 });
      const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
      response.headers.set('WWW-Authenticate', `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`);
      return response;
    }

    const body = await req.json();
    const { jsonrpc, id, method, params } = body;

    if (jsonrpc !== '2.0') {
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
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            tools: getMCPToolsForUser(admin),
          },
        });
      }

      case 'tools/call': {
        const { name, arguments: toolArgs } = params || {};
        if (!name) {
          return NextResponse.json({
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: 'Missing tool name' },
          });
        }

        const toolResult = await handleMCPToolCall(name, toolArgs || {}, userId);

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
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32603, message: `Internal server error: ${message}` },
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

