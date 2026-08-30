import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

/**
 * GET /api/analytics/dashboard
 * Returns aggregated analytics data for dashboard
 * Query params: timeframe (7days, 30days, 90days, all)
 */
export async function GET(req: NextRequest) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const timeframe = searchParams.get('timeframe') || '30days';

    // Calculate date filter
    const now = new Date();
    let dateFilter: Date | null = null;
    
    switch (timeframe) {
      case '7days':
        dateFilter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30days':
        dateFilter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90days':
        dateFilter = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case 'all':
      default:
        dateFilter = null;
    }

    // Get total metrics
    const totalMetrics = await prisma.$queryRaw`
      SELECT 
        COUNT(*)::int as total_posts,
        COALESCE(SUM(impressions), 0)::int as total_impressions,
        COALESCE(SUM(clicks), 0)::int as total_clicks,
        COALESCE(SUM(likes), 0)::int as total_likes,
        COALESCE(SUM(comments), 0)::int as total_comments,
        COALESCE(SUM(shares), 0)::int as total_shares,
        COALESCE(AVG(engagement_rate), 0)::float as avg_engagement_rate
      FROM post_analytics
      WHERE user_id = ${userId}
        ${dateFilter ? `AND posted_at >= ${dateFilter}` : ''}
    ` as any[];

    const metrics = totalMetrics[0] || {
      total_posts: 0,
      total_impressions: 0,
      total_clicks: 0,
      total_likes: 0,
      total_comments: 0,
      total_shares: 0,
      avg_engagement_rate: 0,
    };

    // Get top performing posts
    const topPosts = await prisma.$queryRaw`
      SELECT 
        id,
        linkedin_post_id,
        post_content_preview,
        posted_at,
        impressions,
        likes,
        comments,
        shares,
        engagement_rate,
        post_type,
        has_media
      FROM post_analytics
      WHERE user_id = ${userId}
        ${dateFilter ? `AND posted_at >= ${dateFilter}` : ''}
      ORDER BY engagement_rate DESC
      LIMIT 10
    ` as any[];

    // Get engagement over time (daily aggregates)
    const engagementOverTime = await prisma.$queryRaw`
      SELECT 
        DATE(posted_at) as date,
        SUM(impressions)::int as impressions,
        SUM(likes)::int as likes,
        SUM(comments)::int as comments,
        SUM(shares)::int as shares,
        AVG(engagement_rate)::float as avg_engagement_rate
      FROM post_analytics
      WHERE user_id = ${userId}
        ${dateFilter ? `AND posted_at >= ${dateFilter}` : ''}
      GROUP BY DATE(posted_at)
      ORDER BY date DESC
      LIMIT 30
    ` as any[];

    // Get post type performance
    const postTypePerformance = await prisma.$queryRaw`
      SELECT 
        COALESCE(post_type, 'unknown') as post_type,
        COUNT(*)::int as count,
        AVG(impressions)::float as avg_impressions,
        AVG(likes)::float as avg_likes,
        AVG(comments)::float as avg_comments,
        AVG(shares)::float as avg_shares,
        AVG(engagement_rate)::float as avg_engagement_rate
      FROM post_analytics
      WHERE user_id = ${userId}
        ${dateFilter ? `AND posted_at >= ${dateFilter}` : ''}
      GROUP BY post_type
      ORDER BY avg_engagement_rate DESC
    ` as any[];

    // Get media vs no-media performance
    const mediaPerformance = await prisma.$queryRaw`
      SELECT 
        has_media,
        COUNT(*)::int as count,
        AVG(impressions)::float as avg_impressions,
        AVG(engagement_rate)::float as avg_engagement_rate
      FROM post_analytics
      WHERE user_id = ${userId}
        ${dateFilter ? `AND posted_at >= ${dateFilter}` : ''}
      GROUP BY has_media
    ` as any[];

    // Get recent posts (last 20)
    const recentPosts = await prisma.$queryRaw`
      SELECT 
        id,
        linkedin_post_id,
        post_content_preview,
        posted_at,
        impressions,
        clicks,
        likes,
        comments,
        shares,
        engagement_rate,
        has_media
      FROM post_analytics
      WHERE user_id = ${userId}
      ORDER BY posted_at DESC
      LIMIT 20
    ` as any[];

    return NextResponse.json({
      success: true,
      timeframe,
      summary: {
        totalPosts: metrics.total_posts,
        totalImpressions: metrics.total_impressions,
        totalClicks: metrics.total_clicks,
        totalLikes: metrics.total_likes,
        totalComments: metrics.total_comments,
        totalShares: metrics.total_shares,
        avgEngagementRate: Math.round(metrics.avg_engagement_rate * 100) / 100,
        totalEngagements: metrics.total_likes + metrics.total_comments + metrics.total_shares,
      },
      topPosts: topPosts.map((post: any) => ({
        id: post.id,
        linkedinPostId: post.linkedin_post_id,
        preview: post.post_content_preview,
        postedAt: post.posted_at,
        impressions: post.impressions,
        likes: post.likes,
        comments: post.comments,
        shares: post.shares,
        engagementRate: Math.round(post.engagement_rate * 100) / 100,
        postType: post.post_type,
        hasMedia: post.has_media,
      })),
      engagementOverTime: engagementOverTime.map((day: any) => ({
        date: day.date,
        impressions: day.impressions,
        likes: day.likes,
        comments: day.comments,
        shares: day.shares,
        avgEngagementRate: Math.round(day.avg_engagement_rate * 100) / 100,
      })),
      postTypePerformance: postTypePerformance.map((type: any) => ({
        postType: type.post_type,
        count: type.count,
        avgImpressions: Math.round(type.avg_impressions),
        avgLikes: Math.round(type.avg_likes),
        avgComments: Math.round(type.avg_comments),
        avgShares: Math.round(type.avg_shares),
        avgEngagementRate: Math.round(type.avg_engagement_rate * 100) / 100,
      })),
      mediaPerformance: mediaPerformance.map((media: any) => ({
        hasMedia: media.has_media,
        count: media.count,
        avgImpressions: Math.round(media.avg_impressions),
        avgEngagementRate: Math.round(media.avg_engagement_rate * 100) / 100,
      })),
      recentPosts: recentPosts.map((post: any) => ({
        id: post.id,
        linkedinPostId: post.linkedin_post_id,
        preview: post.post_content_preview,
        postedAt: post.posted_at,
        impressions: post.impressions,
        clicks: post.clicks,
        likes: post.likes,
        comments: post.comments,
        shares: post.shares,
        engagementRate: Math.round(post.engagement_rate * 100) / 100,
        hasMedia: post.has_media,
      })),
    });
  } catch (error: any) {
    console.error('[Analytics Dashboard] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch analytics' },
      { status: 500 }
    );
  }
}
