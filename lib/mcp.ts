import { prisma } from '@/lib/prisma';
import { generatePost } from '@/lib/ai-generator';
import { formatForLinkedIn } from '@/lib/formatting-engine';
import { applyUnicodeFormat } from '@/lib/unicode-formatter';
import { decrypt } from '@/lib/encryption';
import crypto from 'crypto';
import { getUserContext, addContentIdea, searchUserKnowledge } from '@/lib/mcp-knowledge-graph';
import { getPostAnalytics, getBestPosts, getContentInsights } from '@/lib/mcp-analytics';
import { getContentCalendar, createContentPlan, schedulePost, updateScheduledPost } from '@/lib/mcp-scheduling';
import { generateFromIdea, generatePostVariations, refinePost } from '@/lib/mcp-generation';
import { updateDraft, listLinkedInAccounts } from '@/lib/mcp-drafts';
import { createBlog, updateBlog } from '@/lib/blogs';
import { auditLog, checkRateLimit } from '@/lib/mcp-security';
import { readBlogCoverImage } from '@/lib/safe-blog-image';
import { logActivity } from '@/lib/admin-auth';
import { getRequiredMCPScope } from '@/lib/mcp-oauth';

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: {
    type: string;
    properties: Record<string, any>;
    required?: string[];
  };
}

const BLOG_MCP_TOOLS: MCPTool[] = [
  {
    name: 'list_blog_posts',
    description: 'Admin only. List blog posts.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_blog_post',
    description: 'Admin only. Get a blog post by id or slug.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        slug: { type: 'string' },
      },
    },
  },
  {
    name: 'create_blog_post',
    description: 'Admin only. Create a blog draft or published post.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        slug: { type: 'string' },
        excerpt: { type: 'string' },
        content: { type: 'string', description: 'Markdown content.' },
        published: { type: 'boolean', default: false },
      },
      required: ['title', 'excerpt', 'content'],
    },
  },
  {
    name: 'update_blog_post',
    description: 'Admin only. Partially update a blog post by id.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        slug: { type: 'string' },
        excerpt: { type: 'string' },
        content: { type: 'string' },
        published: { type: 'boolean' },
      },
      required: ['id'],
    },
  },
  {
    name: 'publish_blog_post',
    description: 'Admin only. Publish a blog post.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'unpublish_blog_post',
    description: 'Admin only. Unpublish a blog post.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'set_blog_cover_image',
    description: 'Admin only. Set a blog cover image from a public HTTPS URL or validated base64 image.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        url: { type: 'string' },
        data: { type: 'string', description: 'Base64 or data:image/...;base64,... image.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'delete_blog_post',
    description: 'Admin only. Permanently delete a blog post.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' }, confirm: { type: 'boolean' } },
      required: ['id', 'confirm'],
    },
  },
];

export const HOOKEDIN_MCP_TOOLS: MCPTool[] = [
  {
    name: 'generate_linkedin_post',
    description: 'Generate an engaging, algorithm-optimized LinkedIn post using HookedIn AI generator.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'The core topic, lesson, story, or idea for the LinkedIn post.',
        },
        postType: {
          type: 'string',
          enum: ['educational', 'story', 'opinion', 'hook-based'],
          description: 'The narrative format of the post.',
          default: 'educational',
        },
        tone: {
          type: 'string',
          enum: ['professional', 'conversational', 'bold', 'storytelling'],
          description: 'The tone of voice.',
          default: 'professional',
        },
        length: {
          type: 'string',
          enum: ['short', 'medium', 'long'],
          description: 'Length target: short (<150 words), medium (150-300 words), long (300-600 words).',
          default: 'medium',
        },
      },
      required: ['topic'],
    },
  },
  {
    name: 'format_linkedin_post',
    description: 'Format existing content with Unicode bold, italics, strategic line breaks, and hashtags for maximum LinkedIn readability.',
    inputSchema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Raw text or markdown to format into LinkedIn-optimized Unicode.',
        },
      },
      required: ['text'],
    },
  },
  {
    name: 'list_user_drafts',
    description: 'List saved drafts and post history from the authenticated HookedIn account.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: {
          type: 'number',
          description: 'Maximum number of drafts to return (default 10).',
          default: 10,
        },
      },
    },
  },
  {
    name: 'create_draft_post',
    description: 'Save a post draft directly to the user HookedIn account.',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Title or topic of the draft.',
        },
        content: {
          type: 'string',
          description: 'Content of the post draft.',
        },
      },
      required: ['content'],
    },
  },
  {
    name: 'publish_to_linkedin',
    description: 'Publish a post directly to the user connected personal LinkedIn profile.',
    inputSchema: {
      type: 'object',
      properties: {
        content: {
          type: 'string',
          description: 'The text content to publish on LinkedIn.',
        },
      },
      required: ['content'],
    },
  },
  {
    name: 'get_user_context',
    description: 'Get complete user context including knowledge graph, content patterns, preferences, and posting schedule. Use this before generating content for better personalization.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'add_content_idea',
    description: 'Add a new content idea or theme to your knowledge graph with optional scheduling.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'The main topic or idea for future content.',
        },
        notes: {
          type: 'string',
          description: 'Additional notes, bullet points, or context about the idea.',
        },
        scheduleFor: {
          type: 'string',
          description: 'When to schedule this idea (ISO date, "tomorrow", "next-week", or "in-X-days").',
        },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Tags for organizing ideas.',
        },
        priority: {
          type: 'string',
          enum: ['low', 'medium', 'high'],
          description: 'Priority level for the idea.',
        },
      },
      required: ['topic'],
    },
  },
  {
    name: 'search_user_knowledge',
    description: 'Search through your past posts, ideas, and successful content to find relevant material.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query (keywords or phrases).',
        },
        filters: {
          type: 'object',
          properties: {
            type: {
              type: 'string',
              enum: ['all', 'posts', 'ideas'],
              description: 'Filter by content type.',
            },
            dateFrom: {
              type: 'string',
              description: 'Start date for filtering (ISO format).',
            },
            dateTo: {
              type: 'string',
              description: 'End date for filtering (ISO format).',
            },
          },
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_post_analytics',
    description: 'Get detailed engagement metrics for a specific published post.',
    inputSchema: {
      type: 'object',
      properties: {
        postId: {
          type: 'string',
          description: 'The ID of the post to analyze.',
        },
      },
      required: ['postId'],
    },
  },
  {
    name: 'get_best_posts',
    description: 'Get your top performing posts with analysis and insights.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: {
          type: 'number',
          description: 'Number of posts to return (max 50).',
          default: 10,
        },
        timeframe: {
          type: 'string',
          enum: ['week', 'month', 'quarter', 'year', 'all'],
          description: 'Time period to analyze.',
          default: 'all',
        },
      },
    },
  },
  {
    name: 'get_content_insights',
    description: 'Get comprehensive analytics: posting patterns, best topics, optimal times, recommendations.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'get_content_calendar',
    description: 'View your content calendar with scheduled posts and ideas.',
    inputSchema: {
      type: 'object',
      properties: {
        startDate: {
          type: 'string',
          description: 'Start date (ISO format). Defaults to today.',
        },
        endDate: {
          type: 'string',
          description: 'End date (ISO format). Defaults to 30 days from start.',
        },
        includeIdeas: {
          type: 'boolean',
          description: 'Include unscheduled ideas in response.',
          default: true,
        },
      },
    },
  },
  {
    name: 'create_content_plan',
    description: 'Generate a strategic content plan for X days based on your knowledge graph and performance data.',
    inputSchema: {
      type: 'object',
      properties: {
        days: {
          type: 'number',
          description: 'Number of days to plan (max 90).',
          default: 30,
        },
        postsPerWeek: {
          type: 'number',
          description: 'Desired posting frequency (max 7).',
          default: 3,
        },
        focusTopics: {
          type: 'array',
          items: { type: 'string' },
          description: 'Specific topics to focus on.',
        },
      },
    },
  },
  {
    name: 'schedule_post',
    description: 'Schedule a post for future publishing with optimal time suggestions.',
    inputSchema: {
      type: 'object',
      properties: {
        content: {
          type: 'string',
          description: 'The post content to schedule.',
        },
        scheduledFor: {
          type: 'string',
          description: 'ISO date/time, or "optimal" for AI-suggested time.',
        },
        accountId: {
          type: 'string',
          description: 'LinkedIn account ID (optional, defaults to primary).',
        },
      },
      required: ['content'],
    },
  },
  {
    name: 'update_scheduled_post',
    description: 'Edit a scheduled post content or reschedule it.',
    inputSchema: {
      type: 'object',
      properties: {
        scheduledId: {
          type: 'string',
          description: 'ID of the scheduled post.',
        },
        content: {
          type: 'string',
          description: 'New content (optional).',
        },
        newScheduledFor: {
          type: 'string',
          description: 'New date/time (optional).',
        },
        status: {
          type: 'string',
          enum: ['pending', 'cancelled'],
          description: 'Update status (optional).',
        },
      },
      required: ['scheduledId'],
    },
  },
  {
    name: 'generate_from_idea',
    description: 'Convert a raw idea or bullet points into a full, well-structured LinkedIn post using AI and your knowledge graph.',
    inputSchema: {
      type: 'object',
      properties: {
        ideaId: {
          type: 'string',
          description: 'ID of an existing idea to expand.',
        },
        topic: {
          type: 'string',
          description: 'Topic/idea to expand (if not using ideaId).',
        },
        notes: {
          type: 'string',
          description: 'Bullet points, context, or notes to incorporate.',
        },
        postType: {
          type: 'string',
          enum: ['educational', 'story', 'opinion', 'hook-based'],
          description: 'Post format.',
        },
        tone: {
          type: 'string',
          enum: ['professional', 'conversational', 'bold', 'storytelling'],
          description: 'Tone of voice.',
        },
        length: {
          type: 'string',
          enum: ['short', 'medium', 'long'],
          description: 'Post length.',
        },
      },
    },
  },
  {
    name: 'generate_post_variations',
    description: 'Create multiple variations of a successful post for A/B testing or repurposing.',
    inputSchema: {
      type: 'object',
      properties: {
        postId: {
          type: 'string',
          description: 'ID of the original post.',
        },
        content: {
          type: 'string',
          description: 'Or provide content directly.',
        },
        variations: {
          type: 'number',
          description: 'Number of variations to create (1-5).',
          default: 3,
        },
        changeLevel: {
          type: 'string',
          enum: ['minor', 'moderate', 'major'],
          description: 'How different the variations should be.',
          default: 'moderate',
        },
      },
    },
  },
  {
    name: 'refine_post',
    description: 'Improve a draft post using analytics insights and your successful patterns.',
    inputSchema: {
      type: 'object',
      properties: {
        postId: {
          type: 'string',
          description: 'ID of the draft to refine.',
        },
        content: {
          type: 'string',
          description: 'Or provide content directly.',
        },
        improvements: {
          type: 'array',
          items: { type: 'string' },
          description: 'Specific improvements to focus on.',
        },
      },
    },
  },
  {
    name: 'update_draft',
    description: 'Edit an existing draft (title, content, type, tone).',
    inputSchema: {
      type: 'object',
      properties: {
        draftId: {
          type: 'string',
          description: 'ID of the draft to update.',
        },
        title: {
          type: 'string',
          description: 'New title.',
        },
        content: {
          type: 'string',
          description: 'New content.',
        },
        postType: {
          type: 'string',
          description: 'New post type.',
        },
        tone: {
          type: 'string',
          description: 'New tone.',
        },
      },
      required: ['draftId'],
    },
  },
  {
    name: 'list_linkedin_accounts',
    description: 'Get all connected LinkedIn accounts with their status, limits, and recommendations.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

export async function isAdminUser(userId?: string): Promise<boolean> {
  if (!userId) return false;
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: { role: true, is_active: true },
  });
  return !!user && user.role === 'admin' && user.is_active;
}

async function logBlogChange(userId: string, action: string, metadata: Record<string, unknown>): Promise<void> {
  await Promise.all([
    logActivity(userId, action, metadata),
    auditLog(userId, action, metadata),
  ]);
}

export function getMCPToolsForUser(isAdmin: boolean): MCPTool[] {
  return isAdmin ? [...HOOKEDIN_MCP_TOOLS, ...BLOG_MCP_TOOLS] : HOOKEDIN_MCP_TOOLS;
}

export async function handleMCPToolCall(
  toolName: string,
  args: any,
  userId?: string,
  scopes?: string[]
): Promise<{ content: Array<{ type: string; text: string }>; isError?: boolean }> {
  try {
    const requiredScope = getRequiredMCPScope(toolName);
    if (scopes && requiredScope && !scopes.includes(requiredScope)) {
      return {
        content: [{ type: 'text', text: `Error: Insufficient scope: ${requiredScope}` }],
        isError: true,
      };
    }

    const blogToolNames = new Set([
      'list_blog_posts', 'get_blog_post', 'create_blog_post', 'update_blog_post',
      'publish_blog_post', 'unpublish_blog_post', 'set_blog_cover_image', 'delete_blog_post',
    ]);
    if (blogToolNames.has(toolName)) {
      if (!(await isAdminUser(userId))) {
        return {
          content: [{ type: 'text', text: 'Error: Admin access required.' }],
          isError: true,
        };
      }
      if (!(await checkRateLimit(userId!, 'mcp_blog', 30))) {
        return {
          content: [{ type: 'text', text: 'Error: MCP rate limit exceeded.' }],
          isError: true,
        };
      }
    }

    switch (toolName) {
      case 'generate_linkedin_post': {
        const { topic, postType = 'educational', tone = 'professional', length = 'medium' } = args;
        if (!topic) {
          return {
            content: [{ type: 'text', text: 'Error: topic argument is required.' }],
            isError: true,
          };
        }

        let apiKey = process.env.GEMINI_API_KEY;
        let personalization: any = undefined;

        if (userId) {
          const user = await prisma.users.findUnique({
            where: { id: userId },
            select: {
              id: true,
              personality: true,
              system_prompt: true,
              bio: true,
              expertise: true,
              target_audience: true,
              writing_style: true,
              key_topics: true,
              api_keys: {
                select: {
                  encrypted_key: true,
                },
              },
            },
          });

          if (user) {
            if (user.api_keys?.[0]?.encrypted_key) {
              try {
                apiKey = decrypt(user.api_keys[0].encrypted_key);
              } catch {}
            }

            personalization = {
              personality: user.personality || undefined,
              systemPrompt: user.system_prompt || undefined,
              bio: user.bio || undefined,
              expertise: user.expertise || undefined,
              targetAudience: user.target_audience || undefined,
              writingStyle: user.writing_style || undefined,
              keyTopics: user.key_topics || undefined,
            };
          }
        }

        if (!apiKey) {
          return {
            content: [{ type: 'text', text: 'Error: No Gemini API Key configured for AI generation.' }],
            isError: true,
          };
        }

        if (!userId) {
          return {
            content: [{ type: 'text', text: 'Authentication required to generate LinkedIn posts.' }],
            isError: true,
          };
        }

        const { reserveAiGeneration, refundAiGeneration } = await import('@/lib/plan-limits');
        const reservation = await reserveAiGeneration(userId, 1);
        if (!reservation.allowed) {
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  error: reservation.error,
                  code: 'plan_limit',
                  limit: reservation.limit,
                  used: reservation.used,
                  upgradeTo: reservation.upgradeTo,
                }),
              },
            ],
            isError: true,
          };
        }

        let rawContent: string;
        try {
          rawContent = await generatePost(apiKey, {
            topic,
            postType: postType as any,
            tone: tone as any,
            length: length as any,
            personalization,
          });
        } catch (err) {
          await refundAiGeneration(userId, 1);
          throw err;
        }

        const formattedContent = formatForLinkedIn(rawContent);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  formattedContent,
                  rawContent,
                  topic,
                  postType,
                  tone,
                  generationsUsed: reservation.used,
                  generationsLimit: reservation.limit,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'format_linkedin_post': {
        const { text } = args;
        if (!text) {
          return {
            content: [{ type: 'text', text: 'Error: text argument is required.' }],
            isError: true,
          };
        }

        let formatted = text;
        formatted = formatted.replace(/\*\*(.+?)\*\*/g, (_: any, c: string) => applyUnicodeFormat(c, 'bold'));
        formatted = formatted.replace(/__(.+?)__/g, (_: any, c: string) => applyUnicodeFormat(c, 'bold'));
        formatted = formatted.replace(/\*(.+?)\*/g, (_: any, c: string) => applyUnicodeFormat(c, 'italic'));
        formatted = formatted.replace(/_(.+?)_/g, (_: any, c: string) => applyUnicodeFormat(c, 'italic'));

        return {
          content: [
            {
              type: 'text',
              text: formatted,
            },
          ],
        };
      }

      case 'list_user_drafts': {
        if (!userId) {
          return {
            content: [{ type: 'text', text: 'Authentication required to access user drafts.' }],
            isError: true,
          };
        }

        const limit = args.limit || 10;
        const posts = await prisma.posts.findMany({
          where: { user_id: userId },
          orderBy: { created_at: 'desc' },
          take: limit,
          select: {
            id: true,
            title: true,
            formatted_content: true,
            created_at: true,
          },
        });

        // Transform to camelCase for response
        const transformedPosts = posts.map(post => ({
          id: post.id,
          title: post.title,
          formattedContent: post.formatted_content,
          createdAt: post.created_at,
        }));

        return {
          content: [{ type: 'text', text: JSON.stringify(transformedPosts, null, 2) }],
        };
      }

      case 'create_draft_post': {
        if (!userId) {
          return {
            content: [{ type: 'text', text: 'Authentication required to save draft.' }],
            isError: true,
          };
        }

        const { title = 'Draft Post', content } = args;
        if (!content) {
          return {
            content: [{ type: 'text', text: 'Error: content is required.' }],
            isError: true,
          };
        }

        // Every plan includes saving drafts.
        const user = await prisma.users.findUnique({
          where: { id: userId },
          select: { id: true },
        });

        if (!user) {
          return {
            content: [{ type: 'text', text: 'Error: User not found.' }],
            isError: true,
          };
        }

        // Create the post with proper fields (matching UI)
        const post = await prisma.posts.create({
          data: {
            id: crypto.randomUUID(),
            user_id: userId,
            linkedin_account_id: null, // MCP drafts are not tied to a specific LinkedIn account
            title: title.slice(0, 100),
            raw_content: content,
            formatted_content: content,
            post_type: null, // Allow null like UI (optional field)
            tone: null, // Allow null like UI (optional field)
            updated_at: new Date(),
          },
        });

        // Log activity (same as UI)
        const { logActivity } = await import('@/lib/admin-auth');
        await logActivity(userId, 'save_post', { postId: post.id, source: 'mcp' });

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ success: true, postId: post.id, title: post.title }, null, 2),
            },
          ],
        };
      }

      case 'publish_to_linkedin': {
        if (!userId) {
          return {
            content: [{ type: 'text', text: 'Authentication required to publish to LinkedIn.' }],
            isError: true,
          };
        }

        const user = await prisma.users.findUnique({
          where: { id: userId },
          select: {
            id: true,
            linkedin_id: true,
            linkedin_access_token: true,
            linkedin_token_expiry: true,
          },
        });

        if (!user || !user.linkedin_access_token) {
          return {
            content: [{ type: 'text', text: 'Error: LinkedIn account is not connected on HookedIn.' }],
            isError: true,
          };
        }

        const profileRes = await fetch('https://api.linkedin.com/v2/userinfo', {
          headers: { Authorization: `Bearer ${user.linkedin_access_token}` },
        });

        if (!profileRes.ok) {
          return {
            content: [{ type: 'text', text: 'Error: LinkedIn token expired or invalid.' }],
            isError: true,
          };
        }

        const profile = await profileRes.json();
        const authorUrn = `urn:li:person:${profile.sub}`;

        const postRes = await fetch('https://api.linkedin.com/v2/ugcPosts', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${user.linkedin_access_token}`,
            'Content-Type': 'application/json',
            'X-Restli-Protocol-Version': '2.0.0',
          },
          body: JSON.stringify({
            author: authorUrn,
            lifecycleState: 'PUBLISHED',
            specificContent: {
              'com.linkedin.ugc.ShareContent': {
                shareCommentary: {
                  text: args.content,
                },
                shareMediaCategory: 'NONE',
              },
            },
            visibility: {
              'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
            },
          }),
        });

        if (!postRes.ok) {
          const err = await postRes.json();
          return {
            content: [{ type: 'text', text: `LinkedIn API error: ${JSON.stringify(err)}` }],
            isError: true,
          };
        }

        const postData = await postRes.json();
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ success: true, linkedinPostId: postData.id, message: 'Published successfully to LinkedIn profile' }, null, 2),
            },
          ],
        };
      }

      case 'get_user_context': {
        const result = await getUserContext(userId);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'add_content_idea': {
        const result = await addContentIdea(userId, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'search_user_knowledge': {
        const result = await searchUserKnowledge(userId, args.query, args.filters);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'get_post_analytics': {
        const result = await getPostAnalytics(userId, args.postId);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'get_best_posts': {
        const result = await getBestPosts(userId, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'get_content_insights': {
        const result = await getContentInsights(userId);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'get_content_calendar': {
        const result = await getContentCalendar(userId, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'create_content_plan': {
        const result = await createContentPlan(userId, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'schedule_post': {
        const result = await schedulePost(userId, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'update_scheduled_post': {
        const result = await updateScheduledPost(userId, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'generate_from_idea': {
        const result = await generateFromIdea(userId, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'generate_post_variations': {
        const result = await generatePostVariations(userId, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'refine_post': {
        const result = await refinePost(userId, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'update_draft': {
        const result = await updateDraft(userId, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'list_linkedin_accounts': {
        const result = await listLinkedInAccounts(userId);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      case 'list_blog_posts': {
        const blogs = await prisma.blogs.findMany({
          orderBy: { created_at: 'desc' },
          select: { id: true, title: true, slug: true, published: true, created_at: true, updated_at: true },
        });
        await auditLog(userId!, 'blog_list');
        return { content: [{ type: 'text', text: JSON.stringify(blogs, null, 2) }] };
      }

      case 'get_blog_post': {
        if (!args.id && !args.slug) {
          return { content: [{ type: 'text', text: 'Error: id or slug is required.' }], isError: true };
        }
        const blog = await prisma.blogs.findFirst({
          where: args.id ? { id: args.id } : { slug: args.slug },
          select: {
            id: true,
            title: true,
            slug: true,
            excerpt: true,
            content: true,
            image_type: true,
            published: true,
            created_at: true,
            updated_at: true,
            author_id: true,
          },
        });
        await auditLog(userId!, 'blog_get', { id: blog?.id, slug: blog?.slug });
        return blog
          ? { content: [{ type: 'text', text: JSON.stringify(blog, null, 2) }] }
          : { content: [{ type: 'text', text: 'Blog post not found.' }], isError: true };
      }

      case 'create_blog_post': {
        const blog = await createBlog(userId!, args);
        await logBlogChange(userId!, 'create_blog', { blogId: blog.id, slug: blog.slug });
        return { content: [{ type: 'text', text: JSON.stringify(blog, null, 2) }] };
      }

      case 'update_blog_post': {
        if (!args.id) {
          return { content: [{ type: 'text', text: 'Error: id is required.' }], isError: true };
        }
        const { id, ...updates } = args;
        const blog = await updateBlog(id, updates);
        await logBlogChange(userId!, 'update_blog', { blogId: id });
        return { content: [{ type: 'text', text: JSON.stringify(blog, null, 2) }] };
      }

      case 'publish_blog_post':
      case 'unpublish_blog_post': {
        if (!args.id) {
          return { content: [{ type: 'text', text: 'Error: id is required.' }], isError: true };
        }
        const published = toolName === 'publish_blog_post';
        const blog = await prisma.blogs.update({
          where: { id: args.id },
          data: { published, updated_at: new Date() },
        });
        await logBlogChange(userId!, published ? 'publish_blog' : 'unpublish_blog', { blogId: blog.id });
        return { content: [{ type: 'text', text: JSON.stringify(blog, null, 2) }] };
      }

      case 'set_blog_cover_image': {
        if (!args.id) {
          return { content: [{ type: 'text', text: 'Error: id is required.' }], isError: true };
        }
        if (
          (args.data !== undefined && typeof args.data !== 'string') ||
          (args.url !== undefined && typeof args.url !== 'string')
        ) {
          return { content: [{ type: 'text', text: 'Error: url and data must be strings.' }], isError: true };
        }
        if (Boolean(args.data) === Boolean(args.url)) {
          return { content: [{ type: 'text', text: 'Error: provide exactly one of url or data.' }], isError: true };
        }
        const { bytes, imageType } = await readBlogCoverImage({ data: args.data, url: args.url });
        const blog = await prisma.blogs.update({
          where: { id: args.id },
          data: { cover_image: bytes, image_type: imageType, updated_at: new Date() },
        });
        await logBlogChange(userId!, 'set_blog_cover_image', { blogId: blog.id });
        return { content: [{ type: 'text', text: JSON.stringify({ id: blog.id, image_type: imageType, success: true }) }] };
      }

      case 'delete_blog_post': {
        if (!args.id || args.confirm !== true) {
          return { content: [{ type: 'text', text: 'Error: confirm must be true and id is required.' }], isError: true };
        }
        await prisma.blogs.delete({ where: { id: args.id } });
        await logBlogChange(userId!, 'delete_blog', { blogId: args.id });
        return { content: [{ type: 'text', text: JSON.stringify({ success: true, id: args.id }) }] };
      }

      default:
        return {
          content: [{ type: 'text', text: `Unknown tool: ${toolName}` }],
          isError: true,
        };
    }
  } catch (error: unknown) {
    console.error(`MCP tool ${toolName} failed:`, error);
    return {
      content: [{ type: 'text', text: 'Tool execution failed. Check the arguments and try again.' }],
      isError: true,
    };
  }
}

