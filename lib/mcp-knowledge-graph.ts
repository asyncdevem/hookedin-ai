/**
 * MCP Tools - Phase 1: Knowledge Graph & Context
 * All tools have strict user isolation
 */

import { prisma } from '@/lib/prisma';
import { secureMCPOperation, sanitizeInput, MCPSecurityError } from '@/lib/mcp-security';
import crypto from 'crypto';

/**
 * Tool 6: get_user_context
 * Get complete user context: knowledge graph + patterns + preferences + schedule
 */
export async function getUserContext(userId?: string) {
  return secureMCPOperation(userId, 'get_user_context', async (validatedUserId) => {
    // Get user profile and preferences
    const user = await prisma.users.findUnique({
      where: { id: validatedUserId },
      select: {
        id: true,
        name: true,
        niche: true,
        personality: true,
        system_prompt: true,
        bio: true,
        expertise: true,
        target_audience: true,
        writing_style: true,
        key_topics: true,
        default_tone: true,
        subscription_tier: true,
      },
    });

    if (!user) {
      throw new MCPSecurityError('User not found');
    }

    // Get recent posts for pattern analysis
    const recentPosts = await prisma.posts.findMany({
      where: { user_id: validatedUserId },
      orderBy: { created_at: 'desc' },
      take: 20,
      select: {
        id: true,
        title: true,
        formatted_content: true,
        post_type: true,
        tone: true,
        created_at: true,
      },
    });

    // Get scheduled posts
    const scheduledPosts = await prisma.scheduled_posts.findMany({
      where: { 
        user_id: validatedUserId,
        status: 'pending',
        scheduled_for: { gte: new Date() },
      },
      orderBy: { scheduled_for: 'asc' },
      take: 10,
      select: {
        id: true,
        post_content: true,
        scheduled_for: true,
        status: true,
      },
    });

    // Analyze patterns from recent posts
    const patterns = analyzeContentPatterns(recentPosts);

    // Build knowledge graph from topics
    const knowledgeGraph = buildKnowledgeGraph(user, recentPosts);

    return {
      profile: {
        name: user.name,
        niche: user.niche,
        personality: user.personality,
        bio: user.bio,
        expertise: user.expertise,
        targetAudience: user.target_audience,
        writingStyle: user.writing_style,
        keyTopics: user.key_topics,
        defaultTone: user.default_tone,
        tier: user.subscription_tier,
      },
      knowledgeGraph,
      patterns,
      schedule: {
        upcomingPosts: scheduledPosts.map(p => ({
          id: p.id,
          scheduledFor: p.scheduled_for,
          preview: p.post_content.substring(0, 100) + '...',
        })),
        totalScheduled: scheduledPosts.length,
      },
      recentActivity: {
        totalPosts: recentPosts.length,
        lastPostDate: recentPosts[0]?.created_at || null,
      },
    };
  });
}

/**
 * Tool 7: add_content_idea
 * Add idea/theme to knowledge graph with optional scheduling
 */
export async function addContentIdea(
  userId?: string,
  idea?: {
    topic: string;
    notes?: string;
    scheduleFor?: string; // ISO date or relative like "next-week"
    tags?: string[];
    priority?: 'low' | 'medium' | 'high';
  }
) {
  return secureMCPOperation(userId, 'add_content_idea', async (validatedUserId) => {
    if (!idea || !idea.topic) {
      throw new MCPSecurityError('Idea topic is required');
    }

    const sanitizedTopic = sanitizeInput(idea.topic, 500);
    const sanitizedNotes = idea.notes ? sanitizeInput(idea.notes, 2000) : undefined;

    // Parse schedule date
    let scheduledFor: Date | null = null;
    if (idea.scheduleFor) {
      scheduledFor = parseScheduleDate(idea.scheduleFor);
    }

    // Create the idea in content_ideas table
    const contentIdea = await prisma.content_ideas.create({
      data: {
        id: crypto.randomUUID(),
        user_id: validatedUserId,
        topic: sanitizedTopic,
        notes: sanitizedNotes || null,
        tags: idea.tags || [],
        priority: idea.priority || 'medium',
        status: 'active',
        scheduled_for: scheduledFor,
        updated_at: new Date(),
      },
    });

    return {
      success: true,
      ideaId: contentIdea.id,
      topic: sanitizedTopic,
      scheduledFor: scheduledFor?.toISOString() || null,
      message: scheduledFor
        ? `Idea added and scheduled for ${scheduledFor.toLocaleDateString()}`
        : 'Idea added to your knowledge graph',
    };
  });
}

/**
 * Tool 8: search_user_knowledge
 * Search past ideas, themes, successful content
 */
export async function searchUserKnowledge(
  userId?: string,
  query?: string,
  filters?: {
    type?: 'all' | 'posts' | 'ideas';
    minEngagement?: number;
    dateFrom?: string;
    dateTo?: string;
  }
) {
  return secureMCPOperation(userId, 'search_user_knowledge', async (validatedUserId) => {
    if (!query || query.trim().length === 0) {
      throw new MCPSecurityError('Search query is required');
    }

    const sanitizedQuery = sanitizeInput(query, 200);
    const searchTerms = sanitizedQuery.toLowerCase().split(' ').filter(t => t.length > 2);

    const results: any[] = [];

    // Search in ideas if requested
    if (!filters?.type || filters.type === 'all' || filters.type === 'ideas') {
      const ideas = await prisma.content_ideas.findMany({
        where: {
          user_id: validatedUserId,
          OR: [
            { topic: { contains: sanitizedQuery, mode: 'insensitive' } },
            { notes: { contains: sanitizedQuery, mode: 'insensitive' } },
          ],
          status: { not: 'deleted' },
        },
        orderBy: { created_at: 'desc' },
        take: 20,
      });

      ideas.forEach(idea => {
        const content = `${idea.topic} ${idea.notes || ''}`.toLowerCase();
        const matchCount = searchTerms.filter(term => content.includes(term)).length;
        const relevance = matchCount / searchTerms.length;

        results.push({
          id: idea.id,
          title: idea.topic,
          type: 'idea',
          priority: idea.priority,
          tags: idea.tags,
          preview: idea.notes?.substring(0, 200) + '...' || 'No notes',
          createdAt: idea.created_at,
          scheduledFor: idea.scheduled_for,
          relevance,
        });
      });
    }

    // Search in posts if requested
    if (!filters?.type || filters.type === 'all' || filters.type === 'posts') {
      const posts = await prisma.posts.findMany({
        where: {
          user_id: validatedUserId,
          OR: [
            { title: { contains: sanitizedQuery, mode: 'insensitive' } },
            { raw_content: { contains: sanitizedQuery, mode: 'insensitive' } },
            { formatted_content: { contains: sanitizedQuery, mode: 'insensitive' } },
          ],
        },
        orderBy: { created_at: 'desc' },
        take: 20,
        select: {
          id: true,
          title: true,
          formatted_content: true,
          post_type: true,
          tone: true,
          created_at: true,
        },
      });

      posts.forEach(post => {
        const content = `${post.title} ${post.formatted_content}`.toLowerCase();
        const matchCount = searchTerms.filter(term => content.includes(term)).length;
        const relevance = matchCount / searchTerms.length;

        results.push({
          id: post.id,
          title: post.title,
          type: 'post',
          preview: post.formatted_content.substring(0, 200) + '...',
          createdAt: post.created_at,
          relevance,
        });
      });
    }

    // Sort by relevance
    results.sort((a, b) => b.relevance - a.relevance);

    return {
      query: sanitizedQuery,
      results: results.slice(0, 10), // Top 10 results
      totalFound: results.length,
    };
  });
}

/**
 * Helper: Analyze content patterns from posts
 */
function analyzeContentPatterns(posts: any[]) {
  if (posts.length === 0) {
    return {
      avgLength: 0,
      commonTones: [],
      commonTypes: [],
      postingFrequency: 'No data',
    };
  }

  const lengths = posts.map(p => p.formatted_content.length);
  const avgLength = Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length);

  const toneCounts: Record<string, number> = {};
  const typeCounts: Record<string, number> = {};

  posts.forEach(post => {
    toneCounts[post.tone || 'unknown'] = (toneCounts[post.tone || 'unknown'] || 0) + 1;
    typeCounts[post.post_type || 'unknown'] = (typeCounts[post.post_type || 'unknown'] || 0) + 1;
  });

  const sortedTones = Object.entries(toneCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([tone]) => tone);

  const sortedTypes = Object.entries(typeCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([type]) => type);

  return {
    avgLength,
    commonTones: sortedTones,
    commonTypes: sortedTypes,
    postingFrequency: `~${posts.length} posts recently`,
  };
}

/**
 * Helper: Build knowledge graph from user data
 */
function buildKnowledgeGraph(user: any, posts: any[]) {
  const topics = new Set<string>();

  // Extract from key topics
  if (user.key_topics) {
    user.key_topics.split(',').forEach((t: string) => topics.add(t.trim()));
  }

  // Extract from expertise
  if (user.expertise) {
    user.expertise.split(',').forEach((t: string) => topics.add(t.trim()));
  }

  // Extract from post titles
  posts.forEach(post => {
    if (post.title) {
      // Simple keyword extraction
      const words = post.title.toLowerCase().split(/\W+/);
      words.forEach((word: string) => {
        if (word.length > 4) topics.add(word);
      });
    }
  });

  return {
    topics: Array.from(topics).slice(0, 20), // Top 20 topics
    nodes: Array.from(topics).slice(0, 20).map(topic => ({
      id: topic,
      type: 'topic',
      label: topic,
    })),
  };
}

/**
 * Helper: Parse schedule date string
 */
function parseScheduleDate(scheduleStr: string): Date {
  // Handle relative dates
  const now = new Date();
  
  if (scheduleStr === 'tomorrow') {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    return tomorrow;
  }

  if (scheduleStr === 'next-week') {
    const nextWeek = new Date(now);
    nextWeek.setDate(nextWeek.getDate() + 7);
    nextWeek.setHours(9, 0, 0, 0);
    return nextWeek;
  }

  if (scheduleStr.startsWith('in-')) {
    const days = parseInt(scheduleStr.replace('in-', '').replace('-days', ''));
    if (!isNaN(days)) {
      const future = new Date(now);
      future.setDate(future.getDate() + days);
      future.setHours(9, 0, 0, 0);
      return future;
    }
  }

  // Try parsing as ISO date
  const parsed = new Date(scheduleStr);
  if (!isNaN(parsed.getTime())) {
    return parsed;
  }

  throw new MCPSecurityError('Invalid schedule date format');
}
