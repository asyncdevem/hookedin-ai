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
      defaultTone: true,
      personality: true,
      systemPrompt: true,
      bio: true,
      expertise: true,
      targetAudience: true,
      writingStyle: true,
      keyTopics: true,
      linkedinId: true,
      linkedinAccessToken: true,
      emailVerified: true,
      onboardingCompleted: true,
      avatar: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  return NextResponse.json({
    ...user,
    hasLinkedInAuth: !!user.linkedinAccessToken,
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
        defaultTone: true,
        personality: true,
        systemPrompt: true,
        bio: true,
        expertise: true,
        targetAudience: true,
        writingStyle: true,
        keyTopics: true,
        onboardingCompleted: true,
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
