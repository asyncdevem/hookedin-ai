import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { encrypt, decrypt } from '@/lib/encryption';
import { testApiKey } from '@/lib/ai-generator';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const apiKeySchema = z.object({
  apiKey: z.string().min(1),
});

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { apiKey } = apiKeySchema.parse(body);

    const encryptedKey = encrypt(apiKey);

    await prisma.api_keys.deleteMany({ where: { user_id: userId } });

    await prisma.api_keys.create({
      data: {
        id: crypto.randomUUID(),
        user_id: userId,
        provider: 'gemini',
        encrypted_key: encryptedKey,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to save API key' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await prisma.api_keys.deleteMany({ where: { user_id: userId } });
  return NextResponse.json({ success: true });
}

export async function GET(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const apiKey = await prisma.api_keys.findFirst({
    where: { user_id: userId },
    select: { id: true, provider: true, created_at: true },
  });

  return NextResponse.json({ hasKey: !!apiKey, apiKey });
}

