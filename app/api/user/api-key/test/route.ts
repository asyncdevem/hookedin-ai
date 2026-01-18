import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { testApiKey } from '@/lib/ai-generator';

const testSchema = z.object({
  apiKey: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { apiKey } = testSchema.parse(body);

    const isValid = await testApiKey(apiKey);

    return NextResponse.json({ valid: isValid });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }
    return NextResponse.json({ valid: false });
  }
}
