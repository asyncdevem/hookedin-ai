/**
 * MCP Tools - Analytics & Performance
 * All tools have strict user isolation
 */

import { prisma } from '@/lib/prisma';
import { secureMCPOperation, validateUserId, MCPSecurityError } from '@/lib/mcp-security';

/**
 * Tool 9: get_post_analytics
 * Get detailed metrics for a specific post
 */
export async function getPostAnalytics(
  userId?: string,
  postId?: string
) {
  return secureMCPOperation(userId, 'get_post_analytics', async (validatedUserId) => {
    if (!postId) {
      throw new MCPSecurityError('Post ID is required');
    }

    // Verify ownership
    const post = await prisma.posts.findFirst({
      where: {
        id: postId,
        user_id: validatedUserId,
      },
      select: {
        id: true,
        title: true,
        formatted_content: true,
        post_type: true,
        tone: true,
        created_at: true,
      },
    });

    if (!post) {
      throw new MCPSecurityError('Post not found or access denied');
    }

    // TODO: In future, integrate with LinkedIn API to get real metrics
    // For now, return mock analytics structure
    return {
      postId: post.id,
      title: post.title,
      type: post.post_type,
      publishedAt: post.created_at,
      analytics: {
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        clicks: 0,
        engagement_rate: 0,
        reach: 0,
      },
      demographics: {
        top_industries: [],
        top_locations: [],
        top_job_titles: [],
      },
      note: 'Analytics integration coming soon. Connect LinkedIn API for real metrics.',
    };
  });
}

/**
 * Tool 10: get_best_posts
 * Get top performing posts based on available metrics
 */
export async function getBestPosts(
  userId?: string,
  options?: {
    limit?: number;
    timeframe?: 'week' | 'month' | 'quarter' | 'year' | 'all';
    metric?: 'engagement' | 'views' | 'created';
  }
) {
  return secureMCPOperation(userId, 'get_best_posts', async (validatedUserId) => {
    const limit = Math.min(options?.limit || 10, 50); // Max 50 posts
    const timeframe = options?.timeframe || 'all';

    // Calculate date filter
    let dateFilter: Date | undefined;
    const now = new Date();
    
    switch (timeframe) {
      case 'week':
        dateFilter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        dateFilter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case 'quarter':
        dateFilter = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case 'year':
        dateFilter = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        break;
    }

    // Get posts
    const posts = await prisma.posts.findMany({
      where: {
        user_id: validatedUserId,
        post_type: { not: 'idea' }, // Exclude ideas
        ...(dateFilter ? { created_at: { gte: dateFilter } } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: limit,
      select: {
        id: true,
        title: true,
        formatted_content: true,
        post_type: true,
        tone: true,
        created_at: true,
      },
    });

    // Analyze each post
    const analyzed = posts.map(post => {
      const analysis = analyzePostContent(post.formatted_content);
      
      return {
        id: post.id,
        title: post.title,
        type: post.post_type,
        tone: post.tone,
        createdAt: post.created_at,
        preview: post.formatted_content.substring(0, 150) + '...',
        analysis: {
          wordCount: analysis.wordCount,
          hasHook: analysis.hasHook,
          hasHashtags: analysis.hasHashtags,
          hashtagCount: analysis.hashtagCount,
          hasEmojis: analysis.hasEmojis,
          hasQuestions: analysis.hasQuestions,
          sentiment: analysis.sentiment,
        },
        // TODO: Add real engagement metrics when LinkedIn API integrated
        engagement: {
          score: 0,
          note: 'Real engagement metrics coming soon',
        },
      };
    });

    return {
      timeframe,
      totalPosts: analyzed.length,
      posts: analyzed,
      summary: {
        avgWordCount: Math.round(
          analyzed.reduce((sum, p) => sum + p.analysis.wordCount, 0) / analyzed.length
        ),
        mostCommonType: getMostCommon(analyzed.map(p => p.type || 'unknown')),
        mostCommonTone: getMostCommon(analyzed.map(p => p.tone || 'unknown')),
        postsWithHashtags: analyzed.filter(p => p.analysis.hasHashtags).length,
        postsWithQuestions: analyzed.filter(p => p.analysis.hasQuestions).length,
      },
    };
  });
}

/**
 * Tool 11: get_content_insights
 * Get overall analytics: best topics, optimal times, engagement patterns
 */
export async function getContentInsights(userId?: string) {
  return secureMCPOperation(userId, 'get_content_insights', async (validatedUserId) => {
    // Get all posts (excluding ideas)
    const posts = await prisma.posts.findMany({
      where: {
        user_id: validatedUserId,
        post_type: { not: 'idea' },
      },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        title: true,
        formatted_content: true,
        post_type: true,
        tone: true,
        created_at: true,
      },
    });

    if (posts.length === 0) {
      return {
        totalPosts: 0,
        message: 'No posts yet. Start creating content to see insights!',
      };
    }

    // Analyze posting patterns
    const postingByDayOfWeek = analyzePostingByDay(posts);
    const postingByHour = analyzePostingByHour(posts);
    
    // Analyze content types
    const typeDistribution = countByField(posts, 'post_type');
    const toneDistribution = countByField(posts, 'tone');

    // Extract topics from posts
    const topicAnalysis = extractTopics(posts);

    // Analyze gaps in content calendar
    const calendarGaps = analyzeCalendarGaps(posts);

    return {
      totalPosts: posts.length,
      dateRange: {
        first: posts[posts.length - 1].created_at,
        last: posts[0].created_at,
      },
      postingPatterns: {
        byDayOfWeek: postingByDayOfWeek,
        optimalDay: Object.entries(postingByDayOfWeek).sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0],
        byHour: postingByHour,
        optimalHour: Object.entries(postingByHour).sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0],
      },
      contentDistribution: {
        types: typeDistribution,
        tones: toneDistribution,
        avgPostLength: Math.round(
          posts.reduce((sum, p) => sum + p.formatted_content.length, 0) / posts.length
        ),
      },
      topTopics: topicAnalysis,
      contentCalendar: {
        postsLast7Days: posts.filter(p => 
          new Date(p.created_at).getTime() > Date.now() - 7 * 24 * 60 * 60 * 1000
        ).length,
        postsLast30Days: posts.filter(p => 
          new Date(p.created_at).getTime() > Date.now() - 30 * 24 * 60 * 60 * 1000
        ).length,
        gaps: calendarGaps,
        recommendedFrequency: calculateRecommendedFrequency(posts),
      },
      recommendations: generateRecommendations(posts, postingByDayOfWeek, typeDistribution),
    };
  });
}

/**
 * Helper: Analyze post content
 */
function analyzePostContent(content: string) {
  const words = content.split(/\s+/).filter(w => w.length > 0);
  const lines = content.split('\n');
  
  return {
    wordCount: words.length,
    lineCount: lines.length,
    hasHook: lines[0]?.length > 20 && lines[0]?.length < 100,
    hasHashtags: content.includes('#'),
    hashtagCount: (content.match(/#\w+/g) || []).length,
    hasEmojis: /[\u{1F300}-\u{1F9FF}]/u.test(content),
    hasQuestions: content.includes('?'),
    sentiment: content.includes('!') ? 'enthusiastic' : 'neutral',
  };
}

/**
 * Helper: Get most common value
 */
function getMostCommon(arr: string[]): string {
  if (arr.length === 0) return 'unknown';
  
  const counts: Record<string, number> = {};
  arr.forEach(val => {
    counts[val] = (counts[val] || 0) + 1;
  });

  return Object.entries(counts).sort(([,a], [,b]) => b - a)[0][0];
}

/**
 * Helper: Analyze posting by day of week
 */
function analyzePostingByDay(posts: any[]) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const counts: Record<string, number> = {};
  
  days.forEach(day => counts[day] = 0);
  
  posts.forEach(post => {
    const day = days[new Date(post.created_at).getDay()];
    counts[day]++;
  });

  return counts;
}

/**
 * Helper: Analyze posting by hour
 */
function analyzePostingByHour(posts: any[]) {
  const counts: Record<string, number> = {};
  
  for (let i = 0; i < 24; i++) {
    counts[`${i}:00`] = 0;
  }
  
  posts.forEach(post => {
    const hour = new Date(post.created_at).getHours();
    counts[`${hour}:00`]++;
  });

  return counts;
}

/**
 * Helper: Count by field
 */
function countByField(posts: any[], field: string) {
  const counts: Record<string, number> = {};
  
  posts.forEach(post => {
    const value = post[field] || 'unknown';
    counts[value] = (counts[value] || 0) + 1;
  });

  return counts;
}

/**
 * Helper: Extract topics
 */
function extractTopics(posts: any[]) {
  const words: Record<string, number> = {};
  
  posts.forEach(post => {
    const title = post.title || '';
    const titleWords = title.toLowerCase().split(/\W+/).filter((w: string) => w.length > 4);
    
    titleWords.forEach((word: string) => {
      words[word] = (words[word] || 0) + 1;
    });
  });

  return Object.entries(words)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 10)
    .map(([topic, count]) => ({ topic, count }));
}

/**
 * Helper: Analyze calendar gaps
 */
function analyzeCalendarGaps(posts: any[]) {
  if (posts.length < 2) return [];
  
  const sortedPosts = [...posts].sort((a, b) => 
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  const gaps = [];
  for (let i = 1; i < sortedPosts.length; i++) {
    const gap = new Date(sortedPosts[i].created_at).getTime() - 
                new Date(sortedPosts[i-1].created_at).getTime();
    const days = Math.round(gap / (24 * 60 * 60 * 1000));
    
    if (days > 7) {
      gaps.push({
        from: sortedPosts[i-1].created_at,
        to: sortedPosts[i].created_at,
        days,
      });
    }
  }

  return gaps.slice(0, 5); // Top 5 gaps
}

/**
 * Helper: Calculate recommended frequency
 */
function calculateRecommendedFrequency(posts: any[]): string {
  if (posts.length < 2) return '3-4 posts per week';
  
  const sortedPosts = [...posts].sort((a, b) => 
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  const firstDate = new Date(sortedPosts[0].created_at);
  const lastDate = new Date(sortedPosts[sortedPosts.length - 1].created_at);
  const daysDiff = Math.round((lastDate.getTime() - firstDate.getTime()) / (24 * 60 * 60 * 1000));
  
  if (daysDiff === 0) return '3-4 posts per week';
  
  const postsPerWeek = (posts.length / daysDiff) * 7;
  
  if (postsPerWeek < 2) return '3-4 posts per week (increase frequency)';
  if (postsPerWeek > 7) return '3-5 posts per week (maintain consistency)';
  
  return `${Math.round(postsPerWeek)} posts per week (good pace)`;
}

/**
 * Helper: Generate recommendations
 */
function generateRecommendations(
  posts: any[],
  dayDistribution: Record<string, number>,
  typeDistribution: Record<string, number>
): string[] {
  const recommendations = [];

  // Day recommendations
  const bestDay = Object.entries(dayDistribution).sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0];
  if (bestDay) {
    recommendations.push(`You post most on ${bestDay}s. Consider scheduling more content for this day.`);
  }

  // Type diversity
  const uniqueTypes = Object.keys(typeDistribution).length;
  if (uniqueTypes < 3) {
    recommendations.push('Try diversifying your post types (educational, story, opinion) for better engagement.');
  }

  // Frequency
  if (posts.length < 10) {
    recommendations.push('Build momentum by posting consistently 3-4 times per week.');
  }

  return recommendations;
}
