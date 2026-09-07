import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { decrypt } from '@/lib/encryption';

export async function POST(req: NextRequest) {
  try {
    // Verify authentication
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'No authorization header' }, { status: 401 });
    }

    const token = authHeader.replace('Bearer ', '');
    const payload = verifyToken(token);

    if (!payload || !payload.userId) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const userId = payload.userId;

    const body = await req.json();
    const { content } = body;

    if (!content || typeof content !== 'string') {
      return NextResponse.json({ error: 'Post content is required' }, { status: 400 });
    }

    // Get user's Gemini API key from database
    let apiKey = process.env.GEMINI_API_KEY; // Platform fallback

    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        api_keys: {
          select: {
            encrypted_key: true,
          },
          take: 1,
        },
      },
    });

    // Use user's own key if available
    if (user?.api_keys?.[0]?.encrypted_key) {
      try {
        apiKey = decrypt(user.api_keys[0].encrypted_key);
      } catch (decryptError) {
        console.error('Failed to decrypt user API key:', decryptError);
      }
    }

    if (!apiKey) {
      return NextResponse.json(
        { error: 'No Gemini API key configured. Please add your API key in settings.' },
        { status: 400 }
      );
    }

    // Analyze content with AI
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const prompt = `You are a professional visual designer specializing in LinkedIn content graphics. Analyze the following LinkedIn post and create a design specification for an engaging visual asset.

POST CONTENT:
${content}

Your task is to:
1. Identify the main topic and key message
2. Extract important statements or data points
3. Determine the most suitable visual layout
4. Provide structured design specifications

Available templates:
- bold_statement: Large impactful headline with optional subtitle (best for strong statements, announcements)
- minimal_quote: Centered quote with attribution (best for inspirational or thought-provoking content)
- problem_solution: Two-column layout showing problem vs solution (best for before/after, comparison)
- numbered_tips: List of numbered items (best for tips, steps, lessons)
- checklist: Checkmarked items in boxes (best for action items, requirements)
- framework: Grid of labeled boxes (best for models, acronyms, frameworks)
- comparison: Side-by-side comparison (best for old way vs new way, myths vs facts)

Return ONLY valid JSON (no markdown, no code blocks) in this exact format:
{
  "template": "template_name",
  "headline": "Main headline text",
  "subtitle": "Optional supporting text",
  "category": "Optional category label (e.g., LEADERSHIP, PRODUCTIVITY)",
  "alignment": "left|center|right",
  "color": "#0a66c2",
  "items": ["item 1", "item 2"],
  "leftText": "Text for left side (problem_solution, comparison)",
  "rightText": "Text for right side (problem_solution, comparison)"
}

Guidelines:
- Keep headlines under 60 characters for readability
- Extract 3-5 key points for list-based templates
- Use alignment: "left" for professional tone, "center" for inspirational
- Choose colors: #0a66c2 (LinkedIn blue), #2ecc71 (success green), #e74c3c (urgent red), #9b59b6 (creative purple)
- If content is a quote or saying, use minimal_quote
- If content describes a problem and solution, use problem_solution
- If content has numbered points or tips, use numbered_tips
- If content has action items or checklist, use checklist
- If content describes a framework or model, use framework
- Otherwise, use bold_statement for maximum impact

Return ONLY the JSON object, nothing else.`;

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text().trim();

    // Parse AI response
    let designSpec;
    try {
      // Remove markdown code blocks if present
      const cleanedText = text
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      
      designSpec = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error('Failed to parse AI response:', text);
      return NextResponse.json(
        { error: 'Failed to parse AI design specification' },
        { status: 500 }
      );
    }

    // Validate design spec structure
    if (!designSpec.template || !designSpec.headline) {
      return NextResponse.json(
        { error: 'Invalid design specification from AI' },
        { status: 500 }
      );
    }

    // Set defaults
    designSpec.alignment = designSpec.alignment || 'left';
    designSpec.color = designSpec.color || '#0a66c2';

    return NextResponse.json({
      success: true,
      design: designSpec,
    });
  } catch (error) {
    console.error('OG asset analysis error:', error);
    return NextResponse.json(
      { error: 'Failed to analyze content for asset generation' },
      { status: 500 }
    );
  }
}
