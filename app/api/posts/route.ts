import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { logActivity } from '@/lib/admin-auth';
import { isPaidUser } from '@/lib/subscription';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const createPostSchema = z.object({
  title: z.string().optional(),
  rawContent: z.string(),
  formattedContent: z.string(),
  postType: z.string().optional(),
  tone: z.string().optional(),
  linkedInAccountId: z.string().optional(),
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
        subscription_tier: true,
        subscription_status: true,
        subscription_ends_at: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const hasPaidSubscription = isPaidUser(
      user.subscription_tier,
      user.subscription_status,
      user.subscription_ends_at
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

    const post = await prisma.posts.create({
      data: {
        id: crypto.randomUUID(),
        user_id: userId,
        linkedin_account_id: data.linkedInAccountId || null,
        title: data.title,
        raw_content: data.rawContent,
        formatted_content: data.formattedContent,
        post_type: data.postType,
        tone: data.tone,
        updated_at: new Date(),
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

  // Get optional accountId filter from query params
  const { searchParams } = new URL(req.url);
  const accountId = searchParams.get('accountId');

  console.log('[API /posts GET] User:', userId, 'AccountId filter:', accountId);

  // Build where clause for filtering
  let whereClause: any = { user_id: userId };
  
  if (accountId && accountId !== 'all') {
    // Filter by specific LinkedIn account
    // Show posts with this account ID OR posts with NULL account ID (legacy posts)
    whereClause = {
      user_id: userId,
      OR: [
        { linkedin_account_id: accountId },
        { linkedin_account_id: null }
      ]
    };
    console.log('[API /posts GET] Filtering by specific account:', accountId, '+ NULL posts');
  } else if (accountId === 'all') {
    // "All Profiles" - show ALL posts from ALL accounts (including NULL)
    whereClause = {
      user_id: userId
    };
    console.log('[API /posts GET] Showing all posts from all accounts (All Profiles)');
  } else {
    // No filter - show all posts from all accounts
    whereClause = { user_id: userId };
    console.log('[API /posts GET] Showing all posts (no filter)');
  }

  // Fetch both draft posts and ALL scheduled posts (not just archived)
  const [draftPosts, scheduledPosts] = await Promise.all([
    prisma.posts.findMany({
      where: whereClause,
      orderBy: { created_at: 'desc' },
      take: 20,
    }),
    prisma.scheduled_posts.findMany({
      where: whereClause,
      orderBy: { updated_at: 'desc' },
      take: 20,
    }),
  ]);

  // Transform draft posts to camelCase
  const transformedDraftPosts = draftPosts.map((post) => ({
    id: post.id,
    userId: post.user_id,
    linkedInAccountId: post.linkedin_account_id,
    title: post.title,
    rawContent: post.raw_content,
    formattedContent: post.formatted_content,
    postType: post.post_type,
    tone: post.tone,
    createdAt: post.created_at,
    updatedAt: post.updated_at,
    hasMedia: post.has_media,
    mediaDescription: post.media_description,
    mediaThumbnail: post.media_thumbnail,
    mediaTitle: post.media_title,
    mediaType: post.media_type,
    mediaUrl: post.media_url,
    source: 'draft' as const,
  }));

  // Transform scheduled posts to match the same format
  const transformedScheduledPosts = scheduledPosts.map((post) => ({
    id: post.id,
    userId: post.user_id,
    linkedInAccountId: post.linkedin_account_id,
    title: undefined, // scheduled posts don't have titles
    rawContent: post.post_content,
    formattedContent: post.post_content,
    postType: undefined,
    tone: undefined,
    createdAt: post.created_at,
    updatedAt: post.updated_at,
    hasMedia: post.has_media,
    mediaDescription: post.media_description,
    mediaThumbnail: post.media_thumbnail,
    mediaTitle: post.media_title,
    mediaType: post.media_type,
    mediaUrl: post.media_url,
    source: 'scheduled' as const,
    status: post.status,
    scheduledFor: post.scheduled_for,
    linkedinPostId: post.linkedin_post_id,
    errorMessage: post.error_message,
  }));

  // Combine and sort by date
  const allPosts = [...transformedDraftPosts, ...transformedScheduledPosts].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  console.log('[API /posts GET] Returning:', allPosts.length, 'posts (', draftPosts.length, 'drafts,', scheduledPosts.length, 'scheduled)');

  return NextResponse.json(allPosts);
}

