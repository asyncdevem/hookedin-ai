import { NextRequest } from 'next/server';
import { verifyToken } from './auth';
import { prisma } from './prisma';

export async function verifyAdmin(req: NextRequest): Promise<string | null> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  if (!payload?.userId) return null;

  const user = await prisma.users.findUnique({
    where: { id: payload.userId },
    select: { id: true, role: true, is_active: true },
  });

  if (!user || user.role !== 'admin' || !user.is_active) return null;

  return user.id;
}

export async function logActivity(
  userId: string,
  action: string,
  metadata?: Record<string, unknown>,
  req?: NextRequest
) {
  try {
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(), // Generate UUID for id
        user_id: userId,
        action,
        metadata: metadata ? JSON.stringify(metadata) : null,
        ip_address: req?.headers.get('x-forwarded-for') || req?.headers.get('x-real-ip') || null,
        user_agent: req?.headers.get('user-agent') || null,
      },
    });
  } catch (error) {
    console.error('Failed to log activity:', error);
  }
}

