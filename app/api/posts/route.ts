import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { logActivity } from '@/lib/admin-auth';
import { isPaidUser } from '@/lib/subscription';

const createPostSchema = z.object({
  title: z.string().optional(),
  rawContent: z.string(),
  formattedContent: z.string(),
  postType: z.string().optional(),
  tone: z.string().optional(),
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
    const data = createPostSchema.parse(body);

    // Check user subscription for saving drafts
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        subscriptionTier: true,
        subscriptionStatus: true,
        subscriptionEndsAt: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const hasPaidSubscription = isPaidUser(
      user.subscriptionTier,
      user.subscriptionStatus,
      user.subscriptionEndsAt
    );

    if (!hasPaidSubscription) {
      return NextResponse.json(
        { 
          error: 'Saving drafts requires a Pro subscription',
          upgradeUrl: '/upgrade',
          feature: 'saveDrafts'
        },
        { status: 403 }
      );
    }

    const post = await prisma.post.create({
      data: {
        ...data,
        userId,
      },
    });

    await logActivity(userId, 'save_post', { postId: post.id }, req);

    return NextResponse.json(post);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to create post' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const posts = await prisma.post.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  return NextResponse.json(posts);
}
