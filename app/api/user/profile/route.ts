import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { logError, createErrorResponse } from '@/lib/error-handler';
import type { Prisma } from '@prisma/client';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


// SECURITY: Enhanced input validation with length limits and strict validation
const updateProfileSchema = z.object({
  name: z.string().min(1, 'Name cannot be empty').max(100, 'Name too long').optional(),
  niche: z.string().max(50, 'Niche too long').optional(),
  defaultTone: z.enum(['professional', 'conversational', 'bold', 'storytelling']).optional(),
  personality: z.enum(['thought_leader', 'storyteller', 'educator', 'motivator', 'analyst', 'innovator']).optional(),
  systemPrompt: z.string().max(2000, 'System prompt too long (max 2000 chars)').optional(),
  bio: z.string().max(500, 'Bio too long (max 500 chars)').optional(),
  expertise: z.string().max(200, 'Expertise too long (max 200 chars)').optional(),
  targetAudience: z.string().max(200, 'Target audience too long (max 200 chars)').optional(),
  writingStyle: z.string().max(100, 'Writing style too long (max 100 chars)').optional(),
  keyTopics: z.string().max(500, 'Key topics too long (max 500 chars)').optional(),
  timezone: z.string().max(50, 'Timezone too long').optional(),
  country: z.string().max(100, 'Country too long').optional(),
  onboardingCompleted: z.boolean().optional(),
}).strict(); // Reject unknown fields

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
      role: true, // Add role field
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
      github_id: true,
      // linkedin_access_token: true, // SECURITY: Never expose tokens to client
      linkedin_access_token: true, // Only for boolean check below
      password: true, // Only for boolean check below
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
    role: user.role, // Add role to response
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
    githubId: user.github_id,
    // linkedinAccessToken: user.linkedin_access_token, // SECURITY: Never expose OAuth tokens
    emailVerified: user.email_verified,
    onboardingCompleted: user.onboarding_completed,
    avatar: user.avatar,
    hasLinkedInAuth: !!user.linkedin_access_token,
    hasPassword: !!user.password,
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

    // Transform camelCase to snake_case for Prisma
    const prismaData: Prisma.usersUpdateInput = {};
    if (data.name !== undefined) prismaData.name = data.name;
    if (data.niche !== undefined) prismaData.niche = data.niche;
    if (data.defaultTone !== undefined) prismaData.default_tone = data.defaultTone;
    if (data.personality !== undefined) prismaData.personality = data.personality;
    if (data.systemPrompt !== undefined) prismaData.system_prompt = data.systemPrompt;
    if (data.bio !== undefined) prismaData.bio = data.bio;
    if (data.expertise !== undefined) prismaData.expertise = data.expertise;
    if (data.targetAudience !== undefined) prismaData.target_audience = data.targetAudience;
    if (data.writingStyle !== undefined) prismaData.writing_style = data.writingStyle;
    if (data.keyTopics !== undefined) prismaData.key_topics = data.keyTopics;
    if (data.timezone !== undefined) prismaData.timezone = data.timezone;
    if (data.country !== undefined) prismaData.country = data.country;
    if (data.onboardingCompleted !== undefined) prismaData.onboarding_completed = data.onboardingCompleted;

    const user = await prisma.users.update({
      where: { id: userId },
      data: prismaData,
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

    // Transform back to camelCase for response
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
      onboardingCompleted: user.onboarding_completed,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    // SECURITY: Sanitize error messages in production
    logError('Profile update', error);
    return createErrorResponse(error, 500, 'Update failed');
  }
}

