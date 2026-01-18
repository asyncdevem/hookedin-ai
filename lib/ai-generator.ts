import { GoogleGenerativeAI } from '@google/generative-ai';

export type PostType = 'educational' | 'story' | 'opinion' | 'hook-based';
export type Tone = 'professional' | 'conversational' | 'bold' | 'storytelling';
export type Length = 'short' | 'medium' | 'long';

export interface GenerationParams {
  topic: string;
  postType: PostType;
  tone: Tone;
  length: Length;
  niche?: string;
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
  const { topic, postType, tone, length, niche } = params;
  
  const nicheContext = niche ? `in the ${niche} niche` : '';
  const lengthGuide = LENGTH_GUIDELINES[length];

  return `You are a LinkedIn content expert. Create a ${postType} LinkedIn post ${nicheContext} about: "${topic}"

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
- Include 3-5 relevant hashtags
- End with a call-to-action that encourages engagement

Write the post now:`;
}

export async function testApiKey(apiKey: string): Promise<boolean> {
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    await model.generateContent('Test');
    return true;
  } catch {
    return false;
  }
}
