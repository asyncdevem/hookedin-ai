/**
 * MCP Tools - Smart Content Generation
 * AI-powered generation with context awareness
 */

import { prisma } from '@/lib/prisma';
import { secureMCPOperation, sanitizeInput, MCPSecurityError } from '@/lib/mcp-security';
import { generatePost } from '@/lib/ai-generator';
import { formatForLinkedIn } from '@/lib/formatting-engine';
import { decrypt } from '@/lib/encryption';
import { reserveAiGeneration, refundAiGeneration, PlanLimitError } from '@/lib/plan-limits';
import crypto from 'crypto';

/**
 * Tool 12: generate_from_idea
 * Convert bullet points/idea into full post with context
 */
export async function generateFromIdea(
  userId?: string,
  data?: {
    ideaId?: string; // Existing idea ID
    topic?: string; // Or provide topic directly
    notes?: string; // Bullet points/context
    postType?: 'educational' | 'story' | 'opinion' | 'hook-based';
    tone?: 'professional' | 'conversational' | 'bold' | 'storytelling';
    length?: 'short' | 'medium' | 'long';
  }
) {
  return secureMCPOperation(userId, 'generate_from_idea', async (validatedUserId) => {
    if (!data || (!data.ideaId && !data.topic)) {
      throw new MCPSecurityError('Either ideaId or topic is required');
    }

    let topic = data.topic;
    let notes = data.notes || '';

    // If ideaId provided, fetch the idea
    if (data.ideaId) {
      const idea = await prisma.posts.findFirst({
        where: {
          id: data.ideaId,
          user_id: validatedUserId,
          post_type: 'idea',
        },
        select: {
          title: true,
          raw_content: true,
        },
      });

      if (!idea) {
        throw new MCPSecurityError('Idea not found or access denied');
      }

      topic = idea.title?.replace('Idea: ', '') || topic;
      notes = idea.raw_content || notes;
    }

    if (!topic) {
      throw new MCPSecurityError('Topic is required');
    }

    // Get user context for personalization
    const user = await prisma.users.findUnique({
      where: { id: validatedUserId },
      select: {
        personality: true,
        system_prompt: true,
        bio: true,
        expertise: true,
        target_audience: true,
        writing_style: true,
        key_topics: true,
        api_keys: {
          select: { encrypted_key: true },
        },
      },
    });

    // Get API key
    let apiKey = process.env.GEMINI_API_KEY;
    if (user?.api_keys?.[0]?.encrypted_key) {
      try {
        apiKey = decrypt(user.api_keys[0].encrypted_key);
      } catch {}
    }

    if (!apiKey) {
      throw new MCPSecurityError('No Gemini API Key configured');
    }

    // Build enhanced prompt with notes
    const enhancedTopic = notes 
      ? `${topic}\n\nContext/Notes:\n${notes}`
      : topic;

    // Reserve 1 AI generation slot on the shared monthly UTC counter
    const reservation = await reserveAiGeneration(validatedUserId, 1);
    if (!reservation.allowed) {
      throw new PlanLimitError({
        error: reservation.error || 'Monthly AI generation limit reached.',
        limit: reservation.limit,
        used: reservation.used,
        upgradeTo: reservation.upgradeTo,
      });
    }

    // Generate post
    let rawContent: string;
    try {
      rawContent = await generatePost(apiKey, {
        topic: enhancedTopic,
        postType: data.postType || 'educational',
        tone: data.tone || 'professional',
        length: data.length || 'medium',
        personalization: user ? {
          personality: user.personality || undefined,
          systemPrompt: user.system_prompt || undefined,
          bio: user.bio || undefined,
          expertise: user.expertise || undefined,
          targetAudience: user.target_audience || undefined,
          writingStyle: user.writing_style || undefined,
          keyTopics: user.key_topics || undefined,
        } : undefined,
      });
    } catch (err) {
      await refundAiGeneration(validatedUserId, 1);
      throw err;
    }

    const formattedContent = formatForLinkedIn(rawContent);

    // Save as draft
    const draft = await prisma.posts.create({
      data: {
        id: crypto.randomUUID(),
        user_id: validatedUserId,
        title: topic.substring(0, 100),
        raw_content: rawContent,
        formatted_content: formattedContent,
        post_type: data.postType || 'educational',
        tone: data.tone || 'professional',
        updated_at: new Date(),
      },
    });

    return {
      success: true,
      draftId: draft.id,
      topic,
      formattedContent,
      rawContent,
      message: 'Post generated from idea and saved as draft',
    };
  });
}

/**
 * Tool 13: generate_post_variations
 * Create variations of high-performing posts
 */
export async function generatePostVariations(
  userId?: string,
  data?: {
    postId?: string; // Original post ID
    content?: string; // Or provide content directly
    variations?: number; // Number of variations (1-5)
    changeLevel?: 'minor' | 'moderate' | 'major';
  }
) {
  return secureMCPOperation(userId, 'generate_post_variations', async (validatedUserId) => {
    const variations = Math.min(data?.variations || 3, 5);
    let originalContent = data?.content;

    // If postId provided, fetch the post
    if (data?.postId) {
      const post = await prisma.posts.findFirst({
        where: {
          id: data.postId,
          user_id: validatedUserId,
        },
        select: {
          formatted_content: true,
          post_type: true,
          tone: true,
        },
      });

      if (!post) {
        throw new MCPSecurityError('Post not found or access denied');
      }

      originalContent = post.formatted_content;
    }

    if (!originalContent) {
      throw new MCPSecurityError('Either postId or content is required');
    }

    const sanitizedContent = sanitizeInput(originalContent, 5000);

    // Get user API key
    const user = await prisma.users.findUnique({
      where: { id: validatedUserId },
      select: {
        api_keys: {
          select: { encrypted_key: true },
        },
      },
    });

    let apiKey = process.env.GEMINI_API_KEY;
    if (user?.api_keys?.[0]?.encrypted_key) {
      try {
        apiKey = decrypt(user.api_keys[0].encrypted_key);
      } catch {}
    }

    if (!apiKey) {
      throw new MCPSecurityError('No Gemini API Key configured');
    }

    // Generate variations using AI
    const changeInstructions = {
      minor: 'Make subtle changes: rephrase some sentences, adjust emojis, tweak the hook',
      moderate: 'Moderate changes: restructure some sections, change examples, vary the tone slightly',
      major: 'Significant changes: completely rewrite while keeping core message, different angle/hook',
    };

    const instruction = changeInstructions[data?.changeLevel || 'moderate'];

    // Reserve one slot per requested variation atomically
    const reservation = await reserveAiGeneration(validatedUserId, variations);
    if (!reservation.allowed) {
      throw new PlanLimitError({
        error: reservation.error || 'Monthly AI generation limit reached.',
        limit: reservation.limit,
        used: reservation.used,
        upgradeTo: reservation.upgradeTo,
      });
    }

    const variationResults = [];
    let failedCount = 0;

    for (let i = 0; i < variations; i++) {
      const prompt = `Create a variation of this LinkedIn post. ${instruction}

Original post:
${sanitizedContent}

Variation ${i + 1}:`;

      try {
        const variation = await generatePost(apiKey, {
          topic: prompt,
          postType: 'educational',
          tone: 'professional',
          length: 'medium',
        });

        const formatted = formatForLinkedIn(variation);

        variationResults.push({
          variationNumber: i + 1,
          content: formatted,
          rawContent: variation,
        });
      } catch (error) {
        failedCount++;
        console.error(`Failed to generate variation ${i + 1}:`, error);
      }
    }

    if (failedCount > 0) {
      await refundAiGeneration(validatedUserId, failedCount);
    }

    return {
      success: true,
      originalContent: sanitizedContent,
      variations: variationResults,
      count: variationResults.length,
      changeLevel: data?.changeLevel || 'moderate',
      generationsUsed: reservation.used - failedCount,
      generationsLimit: reservation.limit,
    };
  });
}

/**
 * Tool 14: refine_post
 * Improve draft using analytics + user patterns
 */
export async function refinePost(
  userId?: string,
  data?: {
    postId?: string; // Draft ID
    content?: string; // Or provide content directly
    improvements?: string[]; // Specific improvements to focus on
  }
) {
  return secureMCPOperation(userId, 'refine_post', async (validatedUserId) => {
    let content = data?.content;
    let postType: string | undefined;
    let tone: string | undefined;

    // If postId provided, fetch the draft
    if (data?.postId) {
      const post = await prisma.posts.findFirst({
        where: {
          id: data.postId,
          user_id: validatedUserId,
        },
        select: {
          formatted_content: true,
          raw_content: true,
          post_type: true,
          tone: true,
        },
      });

      if (!post) {
        throw new MCPSecurityError('Post not found or access denied');
      }

      content = post.formatted_content || post.raw_content;
      postType = post.post_type || undefined;
      tone = post.tone || undefined;
    }

    if (!content) {
      throw new MCPSecurityError('Either postId or content is required');
    }

    const sanitizedContent = sanitizeInput(content, 5000);

    // Analyze current content
    const analysis = analyzePostQuality(sanitizedContent);

    // Get user's best performing patterns
    const bestPosts = await prisma.posts.findMany({
      where: {
        user_id: validatedUserId,
        post_type: { not: 'idea' },
      },
      orderBy: { created_at: 'desc' },
      take: 10,
      select: {
        formatted_content: true,
        post_type: true,
        tone: true,
      },
    });

    const patterns = extractSuccessPatterns(bestPosts);

    // Get API key
    const user = await prisma.users.findUnique({
      where: { id: validatedUserId },
      select: {
        api_keys: {
          select: { encrypted_key: true },
        },
      },
    });

    let apiKey = process.env.GEMINI_API_KEY;
    if (user?.api_keys?.[0]?.encrypted_key) {
      try {
        apiKey = decrypt(user.api_keys[0].encrypted_key);
      } catch {}
    }

    if (!apiKey) {
      throw new MCPSecurityError('No Gemini API Key configured');
    }

    // Build refinement prompt
    const improvements = data?.improvements || [
      'stronger hook',
      'better flow',
      'more engagement',
      'clearer call-to-action',
    ];

    const refinementPrompt = `Improve this LinkedIn post based on these insights:

Original Post:
${sanitizedContent}

Analysis:
- Current quality score: ${analysis.score}/100
- Issues: ${analysis.issues.join(', ') || 'None'}

Success Patterns (from your top posts):
- Average length: ${patterns.avgLength} chars
- Common elements: ${patterns.commonElements.join(', ')}
- Hashtag count: ${patterns.avgHashtags}

Focus on these improvements: ${improvements.join(', ')}

Refined version:`;

    // Reserve 1 AI generation slot on the shared monthly UTC counter
    const reservation = await reserveAiGeneration(validatedUserId, 1);
    if (!reservation.allowed) {
      throw new PlanLimitError({
        error: reservation.error || 'Monthly AI generation limit reached.',
        limit: reservation.limit,
        used: reservation.used,
        upgradeTo: reservation.upgradeTo,
      });
    }

    let refined: string;
    try {
      refined = await generatePost(apiKey, {
        topic: refinementPrompt,
        postType: postType as any || 'educational',
        tone: tone as any || 'professional',
        length: 'medium',
      });
    } catch (err) {
      await refundAiGeneration(validatedUserId, 1);
      throw err;
    }

    const formattedRefined = formatForLinkedIn(refined);

    // Analyze refined version
    const refinedAnalysis = analyzePostQuality(formattedRefined);

    return {
      success: true,
      original: {
        content: sanitizedContent,
        analysis,
      },
      refined: {
        content: formattedRefined,
        rawContent: refined,
        analysis: refinedAnalysis,
      },
      improvement: {
        scoreDelta: refinedAnalysis.score - analysis.score,
        fixedIssues: analysis.issues.filter(issue => 
          !refinedAnalysis.issues.includes(issue)
        ),
      },
      message: 'Post refined based on your success patterns',
    };
  });
}

/**
 * Helper: Analyze post quality
 */
function analyzePostQuality(content: string) {
  const issues = [];
  let score = 100;

  const lines = content.split('\n').filter(l => l.trim());
  const words = content.split(/\s+/).filter(w => w.length > 0);
  const hasHashtags = content.includes('#');
  const hasEmojis = /[\u{1F300}-\u{1F9FF}]/u.test(content);
  const hasQuestion = content.includes('?');

  // Check hook (first line)
  if (lines.length > 0) {
    const firstLine = lines[0];
    if (firstLine.length < 30) {
      issues.push('Weak hook (too short)');
      score -= 10;
    }
    if (firstLine.length > 120) {
      issues.push('Hook too long');
      score -= 5;
    }
  }

  // Check length
  if (words.length < 50) {
    issues.push('Too short (under 50 words)');
    score -= 15;
  }
  if (words.length > 600) {
    issues.push('Too long (over 600 words)');
    score -= 10;
  }

  // Check engagement elements
  if (!hasHashtags) {
    issues.push('Missing hashtags');
    score -= 10;
  }

  if (!hasEmojis) {
    issues.push('No emojis for visual appeal');
    score -= 5;
  }

  if (!hasQuestion) {
    issues.push('No call-to-action question');
    score -= 10;
  }

  // Check formatting
  if (lines.length < 3) {
    issues.push('Poor formatting (needs line breaks)');
    score -= 10;
  }

  return {
    score: Math.max(score, 0),
    wordCount: words.length,
    lineCount: lines.length,
    hasHashtags,
    hasEmojis,
    hasQuestion,
    issues,
  };
}

/**
 * Helper: Extract success patterns
 */
function extractSuccessPatterns(posts: any[]) {
  if (posts.length === 0) {
    return {
      avgLength: 0,
      avgHashtags: 3,
      commonElements: ['hooks', 'hashtags', 'questions'],
    };
  }

  const lengths = posts.map(p => p.formatted_content.length);
  const hashtagCounts = posts.map(p => 
    (p.formatted_content.match(/#\w+/g) || []).length
  );

  const commonElements = [];
  
  const withEmojis = posts.filter(p => 
    /[\u{1F300}-\u{1F9FF}]/u.test(p.formatted_content)
  ).length;
  
  const withQuestions = posts.filter(p => 
    p.formatted_content.includes('?')
  ).length;

  if (withEmojis > posts.length / 2) commonElements.push('emojis');
  if (withQuestions > posts.length / 2) commonElements.push('questions');
  commonElements.push('hashtags'); // Always include

  return {
    avgLength: Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length),
    avgHashtags: Math.round(hashtagCounts.reduce((a, b) => a + b, 0) / hashtagCounts.length),
    commonElements,
  };
}
