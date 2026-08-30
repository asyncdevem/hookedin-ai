import { prisma } from '@/lib/prisma';
import { generatePost } from '@/lib/ai-generator';
import { formatForLinkedIn } from '@/lib/formatting-engine';
import { applyUnicodeFormat } from '@/lib/unicode-formatter';
import { decrypt } from '@/lib/encryption';
import crypto from 'crypto';

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: {
    type: string;
    properties: Record<string, any>;
    required?: string[];
  };
}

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
];

export async function handleMCPToolCall(
  toolName: string,
  args: any,
  userId?: string
): Promise<{ content: Array<{ type: string; text: string }>; isError?: boolean }> {
  try {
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

        const rawContent = await generatePost(apiKey, {
          topic,
          postType: postType as any,
          tone: tone as any,
          length: length as any,
          personalization,
        });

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

        const post = await prisma.posts.create({
          data: {
            id: crypto.randomUUID(),
            user_id: userId,
            title: title.slice(0, 100),
            raw_content: content,
            formatted_content: content,
            post_type: 'mcp_created',
            tone: 'custom',
            updated_at: new Date(),
          },
        });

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

      default:
        return {
          content: [{ type: 'text', text: `Unknown tool: ${toolName}` }],
          isError: true,
        };
    }
  } catch (error: any) {
    return {
      content: [{ type: 'text', text: `Tool execution failed: ${error?.message || String(error)}` }],
      isError: true,
    };
  }
}

