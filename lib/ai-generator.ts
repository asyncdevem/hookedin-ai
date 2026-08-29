import { GoogleGenerativeAI } from '@google/generative-ai';

export type PostType = 'educational' | 'story' | 'opinion' | 'hook-based';
export type Tone = 'professional' | 'conversational' | 'bold' | 'storytelling';
export type Length = 'short' | 'medium' | 'long';

export interface UserPersonalization {
  personality?: string;
  systemPrompt?: string;
  bio?: string;
  expertise?: string;
  targetAudience?: string;
  writingStyle?: string;
  keyTopics?: string;
}

export interface GenerationParams {
  topic: string;
  postType: PostType;
  tone: Tone;
  length: Length;
  niche?: string;
  personalization?: UserPersonalization;
}

const LENGTH_GUIDELINES = {
  short: '100-150 words, 3-5 sentences',
  medium: '150-250 words, 6-10 sentences',
  long: '250-400 words, 10-15 sentences',
};

export async function generatePost(
  apiKey: string,
  params: GenerationParams
): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const prompt = buildPrompt(params);
  
  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`AI generation failed: ${error.message}`);
    }
    throw new Error('AI generation failed');
  }
}

function buildPrompt(params: GenerationParams): string {
  const { topic, postType, tone, length, niche, personalization } = params;
  
  const nicheContext = niche ? `in the ${niche} niche` : '';
  const lengthGuide = LENGTH_GUIDELINES[length];

  // Build personalized context
  let personalizedContext = '';
  
  if (personalization?.systemPrompt) {
    // Use custom system prompt if provided
    personalizedContext = `\n\nYour Identity & Style:\n${personalization.systemPrompt}`;
  } else {
    // Build context from individual fields
    const contextParts = [];
    
    if (personalization?.personality) {
      const personalityMap: Record<string, string> = {
        'thought_leader': 'You are a thought leader who shares insights and industry expertise',
        'storyteller': 'You are a storyteller who engages through personal narratives',
        'educator': 'You are an educator who teaches and explains concepts clearly',
        'motivator': 'You are a motivator who inspires and encourages others',
        'analyst': 'You are an analyst with a data-driven and analytical approach',
        'innovator': 'You are an innovator who focuses on new ideas and trends',
      };
      contextParts.push(personalityMap[personalization.personality] || '');
    }
    
    if (personalization?.bio) {
      contextParts.push(`Background: ${personalization.bio}`);
    }
    
    if (personalization?.expertise) {
      contextParts.push(`Expertise: ${personalization.expertise}`);
    }
    
    if (personalization?.targetAudience) {
      contextParts.push(`Target Audience: ${personalization.targetAudience}`);
    }
    
    if (personalization?.writingStyle) {
      contextParts.push(`Writing Style: ${personalization.writingStyle}`);
    }
    
    if (personalization?.keyTopics) {
      contextParts.push(`Key Topics: ${personalization.keyTopics}`);
    }
    
    if (contextParts.length > 0) {
      personalizedContext = `\n\nYour Identity & Style:\n${contextParts.join('\n')}`;
    }
  }

  return `You are a LinkedIn content expert. Create a ${postType} LinkedIn post ${nicheContext} about: "${topic}"${personalizedContext}

Requirements:
- Tone: ${tone}
- Length: ${lengthGuide}
- Start with a STRONG hook in the first 1-2 lines that stops the scroll
- Use short paragraphs (1-2 sentences each)
- Make it engaging and valuable
- ${postType === 'story' ? 'Tell a compelling story with a clear lesson' : ''}
- ${postType === 'educational' ? 'Provide actionable insights or tips' : ''}
- ${postType === 'opinion' ? 'Share a unique perspective with supporting reasoning' : ''}
- ${postType === 'hook-based' ? 'Lead with an attention-grabbing statement or question' : ''}
- **IMPORTANT**: Use **bold** (markdown syntax with **text**) to highlight key words, important phrases, and main takeaways throughout the post
- Bold 5-10 important words or short phrases that emphasize the core message
- Include 3-5 relevant hashtags at the end
- End with a call-to-action that encourages engagement
${personalization ? '- Write in YOUR authentic voice based on your identity and style above' : ''}

Formatting Guidelines:
- Use **bold** for emphasis on critical points (e.g., **key insight**, **important concept**)
- Keep line breaks for readability
- Use emojis sparingly if they fit the tone

Write the post now:`;
}

export async function testApiKey(apiKey: string, userName?: string): Promise<{ success: boolean; message?: string }> {
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    
    const welcomePrompt = userName 
      ? `Say a brief welcome message to ${userName} who just connected their API key to HookedIn. Keep it under 20 words and encouraging.`
      : 'Say "API key connected successfully!"';
    
    const result = await model.generateContent(welcomePrompt);
    const response = result.response;
    const message = response.text();
    
    return { success: true, message };
  } catch {
    return { success: false };
  }
}

