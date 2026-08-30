import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

const updateProfileSchema = z.object({
  name: z.string().optional(),
  niche: z.string().optional(),
  defaultTone: z.string().optional(),
  personality: z.string().optional(),
  systemPrompt: z.string().optional(),
  bio: z.string().optional(),
  expertise: z.string().optional(),
  targetAudience: z.string().optional(),
  writingStyle: z.string().optional(),
  keyTopics: z.string().optional(),
  timezone: z.string().optional(),
  country: z.string().optional(),
  onboardingCompleted: z.boolean().optional(),
});

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

export async function GET(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      niche: true,
      default_tone: true,
      personality: true,
      system_prompt: true,
      bio: true,
      expertise: true,
      target_audience: true,
      writing_style: true,
      key_topics: true,
      timezone: true,
      country: true,
      linkedin_id: true,
      linkedin_access_token: true,
      email_verified: true,
      onboarding_completed: true,
      avatar: true,
      subscription_tier: true,
      subscription_status: true,
      credits_remaining: true,
      credits_total: true,
      credits_reset_date: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Transform to camelCase for frontend
  return NextResponse.json({
    id: user.id,
    email: user.email,
    name: user.name,
    niche: user.niche,
    defaultTone: user.default_tone,
    personality: user.personality,
    systemPrompt: user.system_prompt,
    bio: user.bio,
    expertise: user.expertise,
    targetAudience: user.target_audience,
    writingStyle: user.writing_style,
    keyTopics: user.key_topics,
    timezone: user.timezone,
    country: user.country,
    linkedinId: user.linkedin_id,
    linkedinAccessToken: user.linkedin_access_token,
    emailVerified: user.email_verified,
    onboardingCompleted: user.onboarding_completed,
    avatar: user.avatar,
    hasLinkedInAuth: !!user.linkedin_access_token,
    subscriptionTier: user.subscription_tier,
    subscriptionStatus: user.subscription_status,
    creditsRemaining: user.credits_remaining || 0,
    creditsTotal: user.credits_total || 0,
    creditsResetDate: user.credits_reset_date,
    isPaid: user.subscription_tier !== 'free',
  });
}

export async function PUT(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const data = updateProfileSchema.parse(body);

    const user = await prisma.users.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        email: true,
        name: true,
        niche: true,
        default_tone: true,
        personality: true,
        system_prompt: true,
        bio: true,
        expertise: true,
        target_audience: true,
        writing_style: true,
        key_topics: true,
        timezone: true,
        country: true,
        onboarding_completed: true,
      },
    });

    return NextResponse.json(user);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}

