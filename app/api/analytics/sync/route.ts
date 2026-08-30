import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import crypto from 'crypto';

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

/**
 * POST /api/analytics/sync
 * Syncs LinkedIn post analytics for user's posts
 * Note: LinkedIn's API has limitations on analytics access
 * This creates placeholder data for demo purposes
 */
export async function POST(req: NextRequest) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get user's posted scheduled posts
    const postedPosts = await prisma.scheduled_posts.findMany({
      where: {
        user_id: userId,
        status: 'posted',
        linkedin_post_id: { not: null },
      },
      orderBy: { scheduled_for: 'desc' },
      take: 50, // Limit to recent 50 posts
    });

    if (postedPosts.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No posts to sync',
        synced: 0,
      });
    }

    let syncedCount = 0;
    const errors: string[] = [];

    for (const post of postedPosts) {
      try {
        // Check if analytics already exist
        const existing = await prisma.$queryRaw`
          SELECT id FROM post_analytics 
          WHERE linkedin_post_id = ${post.linkedin_post_id}
          LIMIT 1
        ` as any[];

        if (existing.length > 0) {
          // Update existing analytics with new metrics
          // In production, you would fetch from LinkedIn API here
          const metrics = generateDemoMetrics(post.scheduled_for);
          
          await prisma.$executeRaw`
            UPDATE post_analytics
            SET 
              impressions = ${metrics.impressions},
              clicks = ${metrics.clicks},
              likes = ${metrics.likes},
              comments = ${metrics.comments},
              shares = ${metrics.shares},
              engagement_rate = ${metrics.engagement_rate},
              last_synced_at = NOW(),
              updated_at = NOW()
            WHERE linkedin_post_id = ${post.linkedin_post_id}
          `;
        } else {
          // Create new analytics entry
          const metrics = generateDemoMetrics(post.scheduled_for);
          
          await prisma.$executeRaw`
            INSERT INTO post_analytics (
              id, user_id, scheduled_post_id, linkedin_post_id,
              post_content_preview, posted_at,
              impressions, clicks, likes, comments, shares, engagement_rate,
              post_type, has_media, media_type,
              last_synced_at, created_at, updated_at
            ) VALUES (
              ${crypto.randomUUID()},
              ${userId},
              ${post.id},
              ${post.linkedin_post_id},
              ${post.post_content.substring(0, 200)},
              ${post.scheduled_for},
              ${metrics.impressions},
              ${metrics.clicks},
              ${metrics.likes},
              ${metrics.comments},
              ${metrics.shares},
              ${metrics.engagement_rate},
              ${post.post_as_page ? 'organization' : 'personal'},
              ${post.has_media},
              ${post.media_type || null},
              NOW(),
              NOW(),
              NOW()
            )
          `;
        }
        
        syncedCount++;
      } catch (error) {
        console.error(`Failed to sync post ${post.id}:`, error);
        errors.push(`Post ${post.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return NextResponse.json({
      success: true,
      synced: syncedCount,
      total: postedPosts.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error: any) {
    console.error('[Analytics Sync] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to sync analytics' },
      { status: 500 }
    );
  }
}

/**
 * Generate demo metrics for a post
 * In production, this would fetch from LinkedIn API
 */
function generateDemoMetrics(postedAt: Date) {
  const now = new Date();
  const hoursSincePost = Math.max(1, (now.getTime() - new Date(postedAt).getTime()) / (1000 * 60 * 60));
  
  // Base metrics that grow over time
  const baseImpressions = Math.floor(Math.random() * 500) + 200;
  const timeMultiplier = Math.min(5, Math.log10(hoursSincePost + 1) * 2);
  
  const impressions = Math.floor(baseImpressions * timeMultiplier);
  const clicks = Math.floor(impressions * (Math.random() * 0.05 + 0.02)); // 2-7% CTR
  const likes = Math.floor(impressions * (Math.random() * 0.03 + 0.01)); // 1-4% like rate
  const comments = Math.floor(likes * (Math.random() * 0.2 + 0.05)); // 5-25% of likes
  const shares = Math.floor(likes * (Math.random() * 0.15 + 0.02)); // 2-17% of likes
  
  const totalEngagements = likes + comments + shares;
  const engagement_rate = impressions > 0 ? (totalEngagements / impressions) * 100 : 0;
  
  return {
    impressions,
    clicks,
    likes,
    comments,
    shares,
    engagement_rate: Math.round(engagement_rate * 100) / 100,
  };
}
