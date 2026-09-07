/**
 * MCP Tools - Content Calendar & Scheduling
 * All tools have strict user isolation
 */

import { prisma } from '@/lib/prisma';
import { secureMCPOperation, sanitizeInput, MCPSecurityError } from '@/lib/mcp-security';
import crypto from 'crypto';

// Timezone offset map (hours from UTC)
const TIMEZONE_OFFSETS: Record<string, number> = {
  'UTC': 0,
  'America/New_York': -5,    // EST
  'America/Chicago': -6,     // CST  
  'America/Denver': -7,      // MST
  'America/Los_Angeles': -8, // PST
  'America/Toronto': -5,
  'America/Vancouver': -8,
  'Europe/London': 0,        // GMT
  'Europe/Paris': 1,         // CET
  'Europe/Berlin': 1,
  'Europe/Madrid': 1,
  'Europe/Rome': 1,
  'Europe/Amsterdam': 1,
  'Europe/Stockholm': 1,
  'Europe/Warsaw': 1,
  'Europe/Moscow': 3,
  'Asia/Dubai': 4,           // GST
  'Asia/Karachi': 5,         // PKT
  'Asia/Kolkata': 5.5,       // IST
  'Asia/Dhaka': 6,
  'Asia/Bangkok': 7,
  'Asia/Singapore': 8,
  'Asia/Jakarta': 7,
  'Asia/Shanghai': 8,
  'Asia/Hong_Kong': 8,
  'Asia/Tokyo': 9,
  'Asia/Seoul': 9,
  'Asia/Manila': 8,
  'Australia/Sydney': 10,    // AEST
  'Australia/Melbourne': 10,
  'Australia/Brisbane': 10,
  'Australia/Perth': 8,
  'Pacific/Auckland': 12,
};

/**
 * Convert local time to UTC
 * FIXED: Proper timezone offset handling
 */
function convertLocalToUTC(dateTimeStr: string, timezone: string): Date {
  const offset = TIMEZONE_OFFSETS[timezone] || 0;
  
  // Parse: "2026-08-30T14:40:00"
  const parts = dateTimeStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!parts) {
    throw new Error('Invalid datetime format');
  }
  
  const [, year, month, day, hour, minute, second] = parts.map(Number);
  
  // TIMEZONE LOGIC:
  // If user is in UTC+5 (Asia/Karachi) and wants 14:40 local time:
  // UTC time = 14:40 - 5 = 09:40 UTC
  // If user is in UTC-5 (America/New_York) and wants 14:40 local time:
  // UTC time = 14:40 + 5 = 19:40 UTC
  //
  // Formula: UTC_hour = local_hour - timezone_offset
  return new Date(Date.UTC(year, month - 1, day, hour - offset, minute, second));
}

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
    
    console.log('[MCP Schedule] User ID:', validatedUserId);
    console.log('[MCP Schedule] User timezone from DB:', user?.timezone);
    console.log('[MCP Schedule] Using timezone:', userTimezone);
    console.log('[MCP Schedule] Input scheduledFor:', data.scheduledFor);

    // Determine schedule time
    let scheduledFor: Date;
    
    if (data.scheduledFor === 'optimal' || !data.scheduledFor) {
      scheduledFor = await calculateOptimalTime(validatedUserId);
    } else {
      const dateStr = data.scheduledFor;
      
      console.log('[MCP Schedule] RAW Input dateStr:', dateStr);
      console.log('[MCP Schedule] Has Z?:', dateStr.endsWith('Z'));
      
      // Check for timezone offset like +05:00 or -08:00 (not date dashes)
      const hasTimezoneOffset = /[+-]\d{2}:\d{2}$/.test(dateStr);
      console.log('[MCP Schedule] Has timezone offset (+HH:MM)?:', hasTimezoneOffset);
      
      // If it has timezone info (Z or +/-HH:MM at end), parse as-is (already has timezone)
      if (dateStr.endsWith('Z') || hasTimezoneOffset) {
        console.log('[MCP Schedule] Branch: Parsing as-is (has timezone info)');
        scheduledFor = new Date(dateStr);
      } else {
        // No timezone info - treat as user's local time and convert to UTC
        console.log('[MCP Schedule] Branch: Converting from local to UTC');
        scheduledFor = convertLocalToUTC(dateStr, userTimezone);
        
        console.log('[MCP Schedule] Input:', dateStr);
        console.log('[MCP Schedule] Timezone:', userTimezone);
        console.log('[MCP Schedule] Converted to UTC:', scheduledFor.toISOString());
      }
      
      if (isNaN(scheduledFor.getTime())) {
        throw new MCPSecurityError('Invalid date format');
      }
    }

    // Verify not in the past
    if (scheduledFor < new Date()) {
      throw new MCPSecurityError('Cannot schedule posts in the past');
    }

    // Verify account ownership if specified, or default to primary account
    let organizationName: string | null = null;
    let linkedInAccountId: string | null = null;
    
    if (data.accountId) {
      // Use specified account
      const account = await prisma.linkedin_accounts.findFirst({
        where: {
          id: data.accountId,
          user_id: validatedUserId,
          is_active: true,
        },
        select: { id: true, name: true },
      });

      if (!account) {
        throw new MCPSecurityError('LinkedIn account not found or access denied');
      }
      organizationName = account.name;
      linkedInAccountId = account.id;
    } else {
      // Default to primary account if no accountId specified
      const primaryAccount = await prisma.linkedin_accounts.findFirst({
        where: {
          user_id: validatedUserId,
          is_active: true,
          is_primary: true,
        },
        select: { id: true, name: true },
      });

      if (primaryAccount) {
        organizationName = primaryAccount.name;
        linkedInAccountId = primaryAccount.id;
      }
      // If no primary account, linkedInAccountId stays null (legacy behavior)
    }

    // Create scheduled post
    const scheduled = await prisma.scheduled_posts.create({
      data: {
        id: crypto.randomUUID(),
        user_id: validatedUserId,
        linkedin_account_id: linkedInAccountId,
        post_content: sanitizedContent,
        scheduled_for: scheduledFor,
        status: 'pending',
        organization_name: organizationName,
        updated_at: new Date(),
      },
    });

    // Initialize QStash client and schedule the webhook
    const { Client } = await import('@upstash/qstash');
    const qstash = new Client({
      token: process.env.QSTASH_TOKEN!,
    });

    const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/qstash`;

    try {
      // Schedule the post with QStash using publishJSON with notBefore
      const qstashResponse = await qstash.publishJSON({
        url: webhookUrl,
        body: {
          scheduledPostId: scheduled.id,
        },
        notBefore: Math.floor(scheduledFor.getTime() / 1000), // Unix timestamp in seconds
        retries: 3,
      });

      // Update scheduled post with QStash message ID
      await prisma.scheduled_posts.update({
        where: { id: scheduled.id },
        data: {
          qstash_message_id: qstashResponse.messageId,
        },
      });

      console.log(`[MCP Schedule] Created QStash job: ${qstashResponse.messageId}`);
      console.log(`[MCP Schedule] Will trigger at: ${scheduledFor.toISOString()}`);

      return {
        success: true,
        scheduledId: scheduled.id,
        scheduledFor: scheduledFor.toISOString(),
        message: `Post scheduled for ${scheduledFor.toLocaleString()}`,
        wasOptimalTime: !data.scheduledFor || data.scheduledFor === 'optimal',
      };
    } catch (qstashError: any) {
      // If QStash scheduling fails, delete the database record
      await prisma.scheduled_posts.delete({
        where: { id: scheduled.id },
      });

      console.error('[MCP Schedule] Failed to schedule with QStash:', qstashError);
      throw new MCPSecurityError(`Failed to schedule post: ${qstashError.message}`);
    }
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

    let needsQStashReschedule = false;
    let newScheduledDate: Date | undefined;

    if (data.newScheduledFor) {
      const newDate = new Date(data.newScheduledFor);
      if (isNaN(newDate.getTime())) {
        throw new MCPSecurityError('Invalid date format');
      }
      if (newDate < new Date()) {
        throw new MCPSecurityError('Cannot schedule posts in the past');
      }
      updateData.scheduled_for = newDate;
      needsQStashReschedule = true;
      newScheduledDate = newDate;
    }

    if (data.status) {
      updateData.status = data.status;
    }

    // If we're rescheduling, handle QStash
    if (needsQStashReschedule && newScheduledDate) {
      const { Client } = await import('@upstash/qstash');
      const qstash = new Client({
        token: process.env.QSTASH_TOKEN!,
      });

      // Cancel the old QStash message if it exists
      if (existing.qstash_message_id) {
        try {
          await qstash.messages.delete(existing.qstash_message_id);
          console.log(`[MCP Update] Cancelled old QStash job: ${existing.qstash_message_id}`);
        } catch (error) {
          console.warn('[MCP Update] Could not cancel old QStash job, it may have already fired:', error);
        }
      }

      // Create new QStash schedule
      const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/qstash`;
      
      try {
        const qstashResponse = await qstash.publishJSON({
          url: webhookUrl,
          body: {
            scheduledPostId: data.scheduledId,
          },
          notBefore: Math.floor(newScheduledDate.getTime() / 1000),
          retries: 3,
        });

        updateData.qstash_message_id = qstashResponse.messageId;
        console.log(`[MCP Update] Created new QStash job: ${qstashResponse.messageId}`);
      } catch (qstashError: any) {
        console.error('[MCP Update] Failed to reschedule with QStash:', qstashError);
        throw new MCPSecurityError(`Failed to reschedule post: ${qstashError.message}`);
      }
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

