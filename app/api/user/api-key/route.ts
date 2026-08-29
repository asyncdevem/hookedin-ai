import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { encrypt, decrypt } from '@/lib/encryption';
import { testApiKey } from '@/lib/ai-generator';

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

    await prisma.apiKey.deleteMany({ where: { userId } });

    await prisma.apiKey.create({
      data: {
        userId,
        provider: 'gemini',
        encryptedKey,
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

  await prisma.apiKey.deleteMany({ where: { userId } });
  return NextResponse.json({ success: true });
}

export async function GET(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const apiKey = await prisma.apiKey.findFirst({
    where: { userId },
    select: { id: true, provider: true, createdAt: true },
  });

  return NextResponse.json({ hasKey: !!apiKey, apiKey });
}

