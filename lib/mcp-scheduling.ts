/**
 * MCP Tools - Content Calendar & Scheduling
 * All tools have strict user isolation
 */

import { prisma } from '@/lib/prisma';
import { secureMCPOperation, sanitizeInput, MCPSecurityError } from '@/lib/mcp-security';
import crypto from 'crypto';

/**
 * Tool 15: get_content_calendar
 * View full content calendar with scheduled posts & idea queue
 */
export async function getContentCalendar(
  userId?: string,
  options?: {
    startDate?: string;
    endDate?: string;
    includeIdeas?: boolean;
  }
) {
  return secureMCPOperation(userId, 'get_content_calendar', async (validatedUserId) => {
    const startDate = options?.startDate ? new Date(options.startDate) : new Date();
    const endDate = options?.endDate 
      ? new Date(options.endDate)
      : new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

    // Get scheduled posts
    const scheduledPosts = await prisma.scheduled_posts.findMany({
      where: {
        user_id: validatedUserId,
        scheduled_for: {
          gte: startDate,
          lte: endDate,
        },
        status: { in: ['pending', 'idea'] },
      },
      orderBy: { scheduled_for: 'asc' },
      select: {
        id: true,
        post_content: true,
        scheduled_for: true,
        status: true,
        organization_name: true,
      },
    });

    // Get ideas if requested
    let ideas: any[] = [];
    if (options?.includeIdeas) {
      ideas = await prisma.posts.findMany({
        where: {
          user_id: validatedUserId,
          post_type: 'idea',
        },
        orderBy: { created_at: 'desc' },
        take: 20,
        select: {
          id: true,
          title: true,
          raw_content: true,
          created_at: true,
          tone: true, // Used as priority
        },
      });
    }

    // Build calendar view
    const calendar = buildCalendarView(startDate, endDate, scheduledPosts);

    return {
      dateRange: {
        start: startDate.toISOString(),
        end: endDate.toISOString(),
      },
      calendar,
      stats: {
        totalScheduled: scheduledPosts.filter(p => p.status === 'pending').length,
        totalIdeas: scheduledPosts.filter(p => p.status === 'idea').length,
        emptyDays: calendar.filter(day => day.status === 'empty').length,
      },
      ideas: ideas.map(idea => ({
        id: idea.id,
        topic: idea.title?.replace('Idea: ', ''),
        notes: idea.raw_content,
        priority: idea.tone || 'medium',
        createdAt: idea.created_at,
      })),
      recommendations: generateSchedulingRecommendations(calendar, scheduledPosts),
    };
  });
}

/**
 * Tool 16: create_content_plan
 * Generate content plan for X days/weeks based on knowledge graph
 */
export async function createContentPlan(
  userId?: string,
  options?: {
    days?: number;
    postsPerWeek?: number;
    focusTopics?: string[];
  }
) {
  return secureMCPOperation(userId, 'create_content_plan', async (validatedUserId) => {
    const days = Math.min(options?.days || 30, 90); // Max 90 days
    const postsPerWeek = Math.min(options?.postsPerWeek || 3, 7); // Max 7 per week
    
    // Get user context
    const user = await prisma.users.findUnique({
      where: { id: validatedUserId },
      select: {
        key_topics: true,
        expertise: true,
        niche: true,
      },
    });

    // Get recent successful posts
    const recentPosts = await prisma.posts.findMany({
      where: {
        user_id: validatedUserId,
        post_type: { not: 'idea' },
      },
      orderBy: { created_at: 'desc' },
      take: 20,
      select: {
        title: true,
        post_type: true,
        tone: true,
      },
    });

    // Build topic pool
    const topics = buildTopicPool(user, recentPosts, options?.focusTopics);

    // Generate plan
    const plan = generateContentPlan(days, postsPerWeek, topics);

    return {
      duration: days,
      postsPerWeek,
      totalPosts: plan.length,
      plan,
      topicDistribution: calculateTopicDistribution(plan),
      message: `Generated ${plan.length} content ideas for the next ${days} days`,
    };
  });
}

/**
 * Tool 17: schedule_post
 * Schedule post with optimal time suggestion
 */
export async function schedulePost(
  userId?: string,
  data?: {
    content: string;
    scheduledFor?: string; // ISO date or "optimal"
    accountId?: string;
  }
) {
  return secureMCPOperation(userId, 'schedule_post', async (validatedUserId) => {
    if (!data || !data.content) {
      throw new MCPSecurityError('Post content is required');
    }

    const sanitizedContent = sanitizeInput(data.content, 3000);

    // Get user's timezone for proper scheduling
    const user = await prisma.users.findUnique({
      where: { id: validatedUserId },
      select: { timezone: true },
    });

    const userTimezone = user?.timezone || 'UTC';

    // Determine schedule time
    let scheduledFor: Date;
    
    if (data.scheduledFor === 'optimal' || !data.scheduledFor) {
      scheduledFor = await calculateOptimalTime(validatedUserId);
    } else {
      // If the scheduledFor string doesn't end with 'Z' or have timezone info,
      // treat it as user's local timezone
      const dateStr = data.scheduledFor;
      
      if (dateStr.endsWith('Z') || dateStr.includes('+') || dateStr.includes('-')) {
        // Has timezone info - use as is (already in UTC)
        scheduledFor = new Date(dateStr);
      } else {
        // No timezone info - treat as user's local time
        // Extract date components
        const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
        if (!match) {
          throw new MCPSecurityError('Invalid date format. Use ISO format: YYYY-MM-DDTHH:mm:ss');
        }
        
        const [, year, month, day, hour, minute, second] = match.map(Number);
        
        // Create a date string in the user's timezone and parse it as local time
        // Then convert to UTC by applying the timezone offset
        const timezoneOffsets: Record<string, number> = {
          'UTC': 0,
          'America/New_York': -5,
          'America/Chicago': -6,
          'America/Denver': -7,
          'America/Los_Angeles': -8,
          'Europe/London': 0,
          'Europe/Paris': 1,
          'Europe/Berlin': 1,
          'Asia/Dubai': 4,
          'Asia/Karachi': 5,
          'Asia/Kolkata': 5.5,
          'Asia/Dhaka': 6,
          'Asia/Bangkok': 7,
          'Asia/Shanghai': 8,
          'Asia/Tokyo': 9,
          'Australia/Sydney': 10,
        };
        
        const offset = timezoneOffsets[userTimezone] || 0;
        
        // Create UTC timestamp: user's local time minus their timezone offset
        // Example: User in UTC+5 wants 7:00 AM → Store as 2:00 AM UTC (7:00 - 5:00)
        scheduledFor = new Date(Date.UTC(year, month - 1, day, hour - offset, minute, second));
      }
      
      if (isNaN(scheduledFor.getTime())) {
        throw new MCPSecurityError('Invalid date format');
      }
    }

    // Verify not in the past
    if (scheduledFor < new Date()) {
      throw new MCPSecurityError('Cannot schedule posts in the past');
    }

    // Verify account ownership if specified
    let organizationName: string | null = null;
    if (data.accountId) {
      const account = await prisma.linkedin_accounts.findFirst({
        where: {
          id: data.accountId,
          user_id: validatedUserId,
          is_active: true,
        },
        select: { name: true },
      });

      if (!account) {
        throw new MCPSecurityError('LinkedIn account not found or access denied');
      }
      organizationName = account.name;
    }

    // Create scheduled post
    const scheduled = await prisma.scheduled_posts.create({
      data: {
        id: crypto.randomUUID(),
        user_id: validatedUserId,
        post_content: sanitizedContent,
        scheduled_for: scheduledFor,
        status: 'pending',
        organization_name: organizationName,
        updated_at: new Date(),
      },
    });

    return {
      success: true,
      scheduledId: scheduled.id,
      scheduledFor: scheduledFor.toISOString(),
      message: `Post scheduled for ${scheduledFor.toLocaleString()}`,
      wasOptimalTime: !data.scheduledFor || data.scheduledFor === 'optimal',
    };
  });
}

/**
 * Tool 18: update_scheduled_post
 * Edit scheduled content or move date
 */
export async function updateScheduledPost(
  userId?: string,
  data?: {
    scheduledId: string;
    content?: string;
    newScheduledFor?: string;
    status?: 'pending' | 'cancelled';
  }
) {
  return secureMCPOperation(userId, 'update_scheduled_post', async (validatedUserId) => {
    if (!data || !data.scheduledId) {
      throw new MCPSecurityError('Scheduled post ID is required');
    }

    // Verify ownership
    const existing = await prisma.scheduled_posts.findFirst({
      where: {
        id: data.scheduledId,
        user_id: validatedUserId,
      },
    });

    if (!existing) {
      throw new MCPSecurityError('Scheduled post not found or access denied');
    }

    // Build update data
    const updateData: any = {
      updated_at: new Date(),
    };

    if (data.content) {
      updateData.post_content = sanitizeInput(data.content, 3000);
    }

    if (data.newScheduledFor) {
      const newDate = new Date(data.newScheduledFor);
      if (isNaN(newDate.getTime())) {
        throw new MCPSecurityError('Invalid date format');
      }
      if (newDate < new Date()) {
        throw new MCPSecurityError('Cannot schedule posts in the past');
      }
      updateData.scheduled_for = newDate;
    }

    if (data.status) {
      updateData.status = data.status;
    }

    // Update
    const updated = await prisma.scheduled_posts.update({
      where: { id: data.scheduledId },
      data: updateData,
    });

    return {
      success: true,
      scheduledId: updated.id,
      updatedFields: Object.keys(updateData),
      message: 'Scheduled post updated successfully',
    };
  });
}

/**
 * Helper: Build calendar view
 */
function buildCalendarView(startDate: Date, endDate: Date, scheduledPosts: any[]) {
  const calendar = [];
  const current = new Date(startDate);

  while (current <= endDate) {
    const dayStr = current.toISOString().split('T')[0];
    const postsForDay = scheduledPosts.filter(p => 
      p.scheduled_for.toISOString().split('T')[0] === dayStr
    );

    calendar.push({
      date: dayStr,
      dayOfWeek: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][current.getDay()],
      status: postsForDay.length > 0 ? 'scheduled' : 'empty',
      posts: postsForDay.map(p => ({
        id: p.id,
        time: p.scheduled_for.toISOString().split('T')[1].substring(0, 5),
        preview: p.post_content.substring(0, 50) + '...',
        type: p.status,
      })),
    });

    current.setDate(current.getDate() + 1);
  }

  return calendar;
}

/**
 * Helper: Generate scheduling recommendations
 */
function generateSchedulingRecommendations(calendar: any[], scheduledPosts: any[]): string[] {
  const recommendations = [];

  const emptyDays = calendar.filter(day => day.status === 'empty').length;
  const scheduledDays = calendar.filter(day => day.status === 'scheduled').length;

  if (emptyDays > scheduledDays) {
    recommendations.push('Consider scheduling more posts. Consistency is key for LinkedIn growth.');
  }

  // Check for multi-post days
  const multiPostDays = calendar.filter(day => day.posts.length > 1).length;
  if (multiPostDays > 3) {
    recommendations.push('You have multiple posts scheduled on the same days. Consider spacing them out.');
  }

  // Check for gaps
  let longestGap = 0;
  let currentGap = 0;
  
  calendar.forEach(day => {
    if (day.status === 'empty') {
      currentGap++;
      longestGap = Math.max(longestGap, currentGap);
    } else {
      currentGap = 0;
    }
  });

  if (longestGap > 7) {
    recommendations.push(`You have a ${longestGap}-day gap in your calendar. Fill it with content ideas.`);
  }

  return recommendations;
}

/**
 * Helper: Build topic pool
 */
function buildTopicPool(user: any, recentPosts: any[], focusTopics?: string[]): string[] {
  const topics = new Set<string>();

  // Add focus topics
  if (focusTopics) {
    focusTopics.forEach(t => topics.add(t));
  }

  // Add user's key topics
  if (user?.key_topics) {
    user.key_topics.split(',').forEach((t: string) => topics.add(t.trim()));
  }

  // Add expertise
  if (user?.expertise) {
    user.expertise.split(',').forEach((t: string) => topics.add(t.trim()));
  }

  // Add niche
  if (user?.niche) {
    topics.add(user.niche);
  }

  // If still too few, add defaults
  if (topics.size < 5) {
    ['Industry Trends', 'Career Growth', 'Best Practices', 'Lessons Learned', 'Tips & Tricks'].forEach(t => topics.add(t));
  }

  return Array.from(topics);
}

/**
 * Helper: Generate content plan
 */
function generateContentPlan(days: number, postsPerWeek: number, topics: string[]) {
  const plan = [];
  const totalPosts = Math.ceil((days / 7) * postsPerWeek);
  const postTypes = ['educational', 'story', 'opinion', 'hook-based'];
  const tones = ['professional', 'conversational', 'bold'];

  // Optimal days: Tuesday, Wednesday, Thursday
  const optimalDays = [2, 3, 4]; // Tuesday, Wednesday, Thursday
  
  const startDate = new Date();
  let currentDate = new Date(startDate);
  let postsCreated = 0;

  while (postsCreated < totalPosts && currentDate.getTime() < startDate.getTime() + days * 24 * 60 * 60 * 1000) {
    const dayOfWeek = currentDate.getDay();
    
    // Only suggest posts on optimal days and not too many per week
    if (optimalDays.includes(dayOfWeek) && postsCreated < totalPosts) {
      const topic = topics[postsCreated % topics.length];
      const type = postTypes[Math.floor(Math.random() * postTypes.length)];
      const tone = tones[Math.floor(Math.random() * tones.length)];

      plan.push({
        suggestedDate: currentDate.toISOString(),
        dayOfWeek: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayOfWeek],
        topic,
        postType: type,
        tone,
        rationale: `${topic} performs well as ${type} content on ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayOfWeek]}s`,
      });

      postsCreated++;
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return plan;
}

/**
 * Helper: Calculate topic distribution
 */
function calculateTopicDistribution(plan: any[]) {
  const distribution: Record<string, number> = {};
  
  plan.forEach(item => {
    distribution[item.topic] = (distribution[item.topic] || 0) + 1;
  });

  return distribution;
}

/**
 * Helper: Calculate optimal posting time
 */
async function calculateOptimalTime(userId: string): Promise<Date> {
  // Get user's past posting patterns
  const recentPosts = await prisma.posts.findMany({
    where: { user_id: userId },
    orderBy: { created_at: 'desc' },
    take: 20,
    select: { created_at: true },
  });

  // Analyze most common hour
  const hourCounts: Record<number, number> = {};
  recentPosts.forEach(post => {
    const hour = new Date(post.created_at).getHours();
    hourCounts[hour] = (hourCounts[hour] || 0) + 1;
  });

  // Default optimal times: Tuesday-Thursday, 9-11am
  const optimalHours = [9, 10, 11];
  let selectedHour = 9;

  if (Object.keys(hourCounts).length > 0) {
    selectedHour = parseInt(
      Object.entries(hourCounts).sort(([,a], [,b]) => b - a)[0][0]
    );
  }

  // Find next optimal day (Tuesday, Wednesday, or Thursday)
  const now = new Date();
  let nextDate = new Date(now);
  nextDate.setDate(nextDate.getDate() + 1);

  while (![2, 3, 4].includes(nextDate.getDay())) {
    nextDate.setDate(nextDate.getDate() + 1);
  }

  nextDate.setHours(selectedHour, 0, 0, 0);

  return nextDate;
}

/**
 * Helper: Convert local time to UTC based on timezone
 */
function convertToUTC(localDate: Date, timezone: string): Date {
  // For simplicity, we'll use a basic offset map
  // In production, consider using a library like 'luxon' or 'date-fns-tz'
  const timezoneOffsets: Record<string, number> = {
    'UTC': 0,
    'America/New_York': -5,
    'America/Chicago': -6,
    'America/Denver': -7,
    'America/Los_Angeles': -8,
    'Europe/London': 0,
    'Europe/Paris': 1,
    'Europe/Berlin': 1,
    'Asia/Dubai': 4,
    'Asia/Karachi': 5,
    'Asia/Kolkata': 5.5,
    'Asia/Dhaka': 6,
    'Asia/Bangkok': 7,
    'Asia/Shanghai': 8,
    'Asia/Tokyo': 9,
    'Australia/Sydney': 10,
  };

  const offset = timezoneOffsets[timezone] || 0;
  
  // Subtract the offset to get UTC
  // If user is in UTC+5 and it's 6:06 AM local, we need 1:06 AM UTC (6:06 - 5:00)
  return new Date(localDate.getTime() - (offset * 60 * 60 * 1000));
}
