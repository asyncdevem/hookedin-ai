import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { decrypt } from '@/lib/encryption';
import { generatePost, GenerationParams } from '@/lib/ai-generator';
import { formatForLinkedIn } from '@/lib/formatting-engine';
import { logActivity } from '@/lib/admin-auth';

const generateSchema = z.object({
  topic: z.string().min(1),
  postType: z.enum(['educational', 'story', 'opinion', 'hook-based']),
  tone: z.enum(['professional', 'conversational', 'bold', 'storytelling']),
  length: z.enum(['short', 'medium', 'long']),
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
    const params = generateSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { apiKeys: true },
    });

    if (!user?.apiKeys[0]) {
      return NextResponse.json(
        { error: 'No API key configured' },
        { status: 400 }
      );
    }

    const apiKey = decrypt(user.apiKeys[0].encryptedKey);

    const generationParams: GenerationParams = {
      ...params,
      niche: user.niche || undefined,
    };

    const rawContent = await generatePost(apiKey, generationParams);
    const formattedContent = formatForLinkedIn(rawContent);

    await logActivity(userId, 'generate_post', { topic: params.topic, postType: params.postType }, req);

    return NextResponse.json({
      rawContent,
      formattedContent,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 });
  }
}
