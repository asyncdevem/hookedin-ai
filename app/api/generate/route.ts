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
import { checkCredits, deductCredits, getGenerationCost } from '@/lib/credits';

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

  // Check rate limit
  const rateLimitResult = await checkRateLimit(req, 'generate');
  if (!rateLimitResult.allowed && rateLimitResult.retryAfter) {
    return createRateLimitResponse(rateLimitResult.retryAfter);
  }

  try {
    const body = await req.json();
    const params = generateSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        subscriptionEndsAt: true,
        creditsRemaining: true,
        niche: true,
        personality: true,
        systemPrompt: true,
        bio: true,
        expertise: true,
        targetAudience: true,
        writingStyle: true,
        keyTopics: true,
        apiKeys: {
          select: {
            id: true,
            encryptedKey: true,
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

    // Check if user has paid subscription
    const hasPaidSubscription = isPaidUser(
      user.subscriptionTier,
      user.subscriptionStatus,
      user.subscriptionEndsAt
    );

    if (!hasPaidSubscription) {
      return NextResponse.json(
        { 
          error: 'This feature requires a Pro subscription',
          upgradeUrl: '/upgrade',
          feature: 'generate'
        },
        { status: 403 }
      );
    }

    // Check and deduct credits
    const operation = params.length === 'long' ? 'longPost' : 'basicPost';
    const creditCheck = await checkCredits(userId, operation);
    
    if (!creditCheck.allowed) {
      return NextResponse.json(
        { 
          error: creditCheck.error,
          upgradeUrl: '/upgrade',
          feature: 'generate',
          creditsNeeded: creditCheck.creditsNeeded,
          creditsRemaining: creditCheck.creditsRemaining,
        },
        { status: 403 }
      );
    }

    if (!user.apiKeys || user.apiKeys.length === 0) {
      return NextResponse.json(
        { error: 'No API key configured. Please add your Gemini API key in Settings.' },
        { status: 400 }
      );
    }

    let apiKey: string;
    try {
      apiKey = decrypt(user.apiKeys[0].encryptedKey);
    } catch (decryptError) {
      console.error('Decryption error:', decryptError);
      return NextResponse.json(
        { error: 'Failed to decrypt API key. Please re-add your API key in Settings.' },
        { status: 500 }
      );
    }

    const generationParams: GenerationParams = {
      ...params,
      niche: user.niche || undefined,
      personalization: {
        personality: user.personality || undefined,
        systemPrompt: user.systemPrompt || undefined,
        bio: user.bio || undefined,
        expertise: user.expertise || undefined,
        targetAudience: user.targetAudience || undefined,
        writingStyle: user.writingStyle || undefined,
        keyTopics: user.keyTopics || undefined,
      },
    };

    const rawContent = await generatePost(apiKey, generationParams);
    const formattedContent = formatForLinkedIn(rawContent);

    // Deduct credits after successful generation
    const deductResult = await deductCredits(userId, operation, {
      topic: params.topic,
      postType: params.postType,
      length: params.length,
    });

    if (!deductResult.success) {
      // Log the error but don't fail the request - user already got their content
      console.error('Failed to deduct credits:', deductResult.error);
    }

    await logActivity(userId, 'generate_post', { 
      topic: params.topic, 
      postType: params.postType,
      creditsUsed: getGenerationCost(params.length),
      creditsRemaining: deductResult.creditsRemaining,
    }, req);

    return NextResponse.json({
      rawContent,
      formattedContent,
      creditsUsed: getGenerationCost(params.length),
      creditsRemaining: deductResult.creditsRemaining,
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
