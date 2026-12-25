import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { decrypt } from '@/lib/encryption';
import { generatePost, GenerationParams } from '@/lib/ai-generator';
import { formatForLinkedIn } from '@/lib/formatting-engine';
import { logActivity } from '@/lib/admin-auth';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import {
  reserveAiGeneration,
  refundAiGeneration,
  planLimitResponse,
} from '@/lib/plan-limits';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

const generateSchema = z.object({
  topic: z.string().trim().min(1).max(2000),
  postType: z.enum(['educational', 'story', 'opinion', 'hook-based']),
  tone: z.enum(['professional', 'conversational', 'bold', 'storytelling']),
  length: z.enum(['short', 'medium', 'long']),
});

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    if (payload?.userId) return payload.userId;
  }
  const cookieToken = req.cookies.get('auth-token')?.value;
  if (cookieToken) {
    const payload = verifyToken(cookieToken);
    if (payload?.userId) return payload.userId;
  }
  return null;
}

export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rateLimitResult = await checkRateLimit(req, 'generate');
  if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
    return createRateLimitResponse(rateLimitResult.retryAfter);
  }

  try {
    const body = await req.json();
    const params = generateSchema.parse(body);

    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        niche: true,
        personality: true,
        system_prompt: true,
        bio: true,
        expertise: true,
        target_audience: true,
        writing_style: true,
        key_topics: true,
        api_keys: {
          select: {
            id: true,
            encrypted_key: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Use the user's saved Gemini key if present, otherwise the platform key.
    // Per owner policy, ALL generations still count toward the monthly UTC limit.
    const ownKey = user.api_keys?.[0]?.encrypted_key;
    let apiKey: string | undefined;
    if (ownKey) {
      try {
        apiKey = decrypt(ownKey);
      } catch (decryptError) {
        console.error('Decryption error:', decryptError);
        return NextResponse.json(
          { error: 'Your saved API key could not be read. Re-add it in Settings.', code: 'api_key_invalid' },
          { status: 400 }
        );
      }
    } else {
      apiKey = process.env.GEMINI_API_KEY;
    }

    if (!apiKey) {
      console.error('[generate] GEMINI_API_KEY is not configured');
      return NextResponse.json(
        { error: 'Post generation is temporarily unavailable. Please try again later.' },
        { status: 503 }
      );
    }

    // Atomically reserve 1 AI generation slot on the shared monthly UTC counter.
    const reservation = await reserveAiGeneration(userId, 1);
    if (!reservation.allowed) {
      return planLimitResponse({
        error: reservation.error || 'Monthly AI generation limit reached.',
        limit: reservation.limit,
        used: reservation.used,
        upgradeTo: reservation.upgradeTo,
      });
    }

    const generationParams: GenerationParams = {
      ...params,
      niche: user.niche || undefined,
      personalization: {
        personality: user.personality || undefined,
        systemPrompt: user.system_prompt || undefined,
        bio: user.bio || undefined,
        expertise: user.expertise || undefined,
        targetAudience: user.target_audience || undefined,
        writingStyle: user.writing_style || undefined,
        keyTopics: user.key_topics || undefined,
      },
    };

    let rawContent: string;
    try {
      rawContent = await generatePost(apiKey, generationParams);
    } catch (generationError) {
      await refundAiGeneration(userId, 1);
      console.error('[generate] Generation failed, slot refunded:', generationError);
      return NextResponse.json(
        { error: 'The AI could not write this post. Your monthly count was not charged. Please try again.' },
        { status: 502 }
      );
    }
    const formattedContent = formatForLinkedIn(rawContent);

    await logActivity(
      userId,
      'generate_post',
      {
        topic: params.topic,
        postType: params.postType,
        length: params.length,
        usedOwnKey: Boolean(ownKey),
        generationsUsed: reservation.used,
        generationsLimit: reservation.limit,
      },
      req
    );

    return NextResponse.json({
      rawContent,
      formattedContent,
      generationsUsed: reservation.used,
      generationsLimit: reservation.limit,
      generationsResetAt: reservation.resetAt.toISOString(),
      // Legacy-friendly numeric remaining count for older clients
      remaining: Math.max(0, reservation.limit - reservation.used),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Check the topic and options and try again.' }, { status: 400 });
    }
    console.error('[generate] Unexpected error:', error);
    return NextResponse.json({ error: 'Generation failed. Please try again.' }, { status: 500 });
  }
}
