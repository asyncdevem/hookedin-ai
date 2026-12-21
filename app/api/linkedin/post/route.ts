import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { isPaidUser } from '@/lib/subscription';
import { buildLinkedInShareContent } from '@/lib/linkedin-media';
import { resolveLinkedInCredentials, LinkedInCredentialError } from '@/lib/linkedin-credentials';
import crypto from 'crypto';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  content: z.string().trim().min(1, 'Content is required').max(3000, 'LinkedIn posts are limited to 3,000 characters'),
  visibility: z.enum(['PUBLIC', 'CONNECTIONS']).default('PUBLIC'),
  // linkedin_accounts.id to post as. Omit to use the primary account.
  linkedInAccountId: z.string().min(1).nullish(),
  media: z
    .object({
      type: z.enum(['image', 'video', 'document', 'article']),
      url: z.string(),
      title: z.string().optional(),
      description: z.string().optional(),
    })
    .nullish(),
});

/**
 * Post immediately to LinkedIn (Post Now feature)
 * Supports text posts and media (images, videos, documents, articles)
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(authHeader.substring(7));
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const user = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        subscription_tier: true,
        subscription_status: true,
        subscription_ends_at: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (!isPaidUser(user.subscription_tier, user.subscription_status, user.subscription_ends_at)) {
      return NextResponse.json(
        {
          error: 'Publishing to LinkedIn is available on paid plans',
          upgradeUrl: '/upgrade',
          feature: 'linkedinPosting',
        },
        { status: 403 }
      );
    }

    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request' }, { status: 400 });
    }
    const { content, visibility, media, linkedInAccountId } = parsed.data;

    let credentials;
    try {
      credentials = await resolveLinkedInCredentials(user.id, linkedInAccountId);
    } catch (error) {
      if (error instanceof LinkedInCredentialError) {
        return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
      }
      throw error;
    }

    const shareContent = await buildLinkedInShareContent(
      credentials.accessToken,
      credentials.personUrn,
      content,
      media ?? null
    );

    const postResponse = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${credentials.accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify({
        author: credentials.personUrn,
        lifecycleState: 'PUBLISHED',
        specificContent: {
          'com.linkedin.ugc.ShareContent': shareContent,
        },
        visibility: {
          'com.linkedin.ugc.MemberNetworkVisibility': visibility,
        },
      }),
    });

    if (!postResponse.ok) {
      const errorData = await postResponse.json().catch(() => ({}));
      console.error('LinkedIn post error:', errorData);
      const message =
        postResponse.status === 401
          ? 'LinkedIn rejected the session. Reconnect the account in Settings → Accounts.'
          : 'LinkedIn did not accept the post. Please try again.';
      return NextResponse.json({ error: message }, { status: postResponse.status });
    }

    const postData = await postResponse.json();

    await prisma.posts.create({
      data: {
        id: crypto.randomUUID(),
        user_id: user.id,
        linkedin_account_id: credentials.accountId,
        title: content.substring(0, 100) || 'LinkedIn Post',
        raw_content: content,
        formatted_content: content,
        post_type: 'linkedin_post',
        has_media: !!media,
        created_at: new Date(),
        updated_at: new Date(),
      },
    });

    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        user_id: user.id,
        action: 'linkedin_post_now',
        metadata: JSON.stringify({
          postId: postData.id,
          linkedInAccountId: credentials.accountId,
          hasMedia: !!media,
          mediaType: media?.type,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      postId: postData.id,
      accountName: credentials.accountName,
      message: 'Published to LinkedIn',
    });
  } catch (error) {
    console.error('LinkedIn posting error:', error);
    return NextResponse.json({ error: 'Failed to post to LinkedIn' }, { status: 500 });
  }
}
