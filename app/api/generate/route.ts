import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { decrypt } from '@/lib/encryption';
import { generatePost, GenerationParams } from '@/lib/ai-generator';
import { formatForLinkedIn } from '@/lib/formatting-engine';
import { logActivity } from '@/lib/admin-auth';
import { isPaidUser } from '@/lib/subscription';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { getGenerationCost } from '@/lib/credits';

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

  // Check rate limit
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
        subscription_tier: true,
        subscription_status: true,
        subscription_ends_at: true,
        credits_remaining: true,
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
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    const isByok = user.subscription_tier === 'byok';
    const isFree = user.subscription_tier === 'free';

    // Paid plans must be active. Free accounts generate with their trial credits.
    if (!isFree && !isPaidUser(user.subscription_tier, user.subscription_status, user.subscription_ends_at)) {
      return NextResponse.json(
        {
          error: 'Your plan has expired. Renew it to keep generating posts.',
          upgradeUrl: '/upgrade',
          feature: 'generate',
          code: 'plan_expired',
        },
        { status: 403 }
      );
    }

    // BYOK generates with the customer's own Gemini key; credit plans may use
    // their own key if they added one, otherwise the platform key.
    const ownKey = user.api_keys?.[0]?.encrypted_key;
    if (isByok && !ownKey) {
      return NextResponse.json(
        { error: 'Add your Gemini API key in Settings to generate on the BYOK plan.', code: 'api_key_required' },
        { status: 400 }
      );
    }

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

    // Reserve credits up front with a conditional update so parallel requests
    // cannot overspend; refunded below if generation fails. BYOK is free.
    const operation = params.length === 'long' ? 'longPost' : 'basicPost';
    const cost = isByok ? 0 : getGenerationCost(params.length);
    if (cost > 0) {
      const reserved = await prisma.users.updateMany({
        where: { id: userId, credits_remaining: { gte: cost } },
        data: { credits_remaining: { decrement: cost } },
      });
      if (reserved.count === 0) {
        return NextResponse.json(
          {
            error: `This post needs ${cost} credit${cost === 1 ? '' : 's'} and you have ${user.credits_remaining ?? 0}.`,
            upgradeUrl: '/upgrade',
            feature: 'generate',
            code: 'insufficient_credits',
            creditsNeeded: cost,
            creditsRemaining: user.credits_remaining ?? 0,
          },
          { status: 403 }
        );
      }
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
      if (cost > 0) {
        await prisma.users.update({
          where: { id: userId },
          data: { credits_remaining: { increment: cost } },
        });
      }
      console.error('[generate] Generation failed, credits refunded:', generationError);
      return NextResponse.json(
        { error: 'The AI could not write this post. No credits were used. Please try again.' },
        { status: 502 }
      );
    }
    const formattedContent = formatForLinkedIn(rawContent);

    const after = await prisma.users.findUnique({
      where: { id: userId },
      select: { credits_remaining: true },
    });
    const creditsRemaining = after?.credits_remaining ?? 0;

    // Same record lib/credits.ts writes, so the admin credit history stays complete.
    if (cost > 0) {
      await prisma.activity_logs.create({
        data: {
          id: crypto.randomUUID(),
          user_id: userId,
          action: 'credit_deducted',
          metadata: JSON.stringify({
            operation,
            creditsDeducted: cost,
            creditsRemaining,
            topic: params.topic,
            postType: params.postType,
            length: params.length,
          }),
        },
      });
    }

    await logActivity(userId, 'generate_post', {
      topic: params.topic,
      postType: params.postType,
      operation,
      creditsUsed: cost,
      creditsRemaining,
    }, req);

    return NextResponse.json({
      rawContent,
      formattedContent,
      creditsUsed: cost,
      creditsRemaining,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Check the topic and options and try again.' }, { status: 400 });
    }
    console.error('[generate] Unexpected error:', error);
    return NextResponse.json({ error: 'Generation failed. Please try again.' }, { status: 500 });
  }
}

