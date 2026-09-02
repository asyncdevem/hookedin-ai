import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { testApiKey } from '@/lib/ai-generator';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const testSchema = z.object({
  apiKey: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { apiKey } = testSchema.parse(body);

    // Get user name from token
    const authHeader = req.headers.get('authorization');
    let userName: string | undefined;
    
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      try {
        const decoded = verifyToken(token);
        if (decoded) {
          const user = await prisma.users.findUnique({
            where: { id: decoded.userId },
            select: { name: true }
          });
          userName = user?.name || undefined;
        }
      } catch {
        // Continue without user name if token is invalid
      }
    }

    const result = await testApiKey(apiKey, userName);

    return NextResponse.json({ 
      valid: result.success,
      message: result.message 
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json({ valid: false });
  }
}

