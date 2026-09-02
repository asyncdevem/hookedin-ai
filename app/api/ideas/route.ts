import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


/**
 * GET /api/ideas - List user's content ideas
 */
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Authorization required' }, { status: 401 });
    }

    const token = authHeader.replace(/^Bearer\s+/i, '');
    const payload = verifyToken(token);
    if (!payload?.userId) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || 'active';
    const priority = searchParams.get('priority');

    const ideas = await prisma.content_ideas.findMany({
      where: {
        user_id: payload.userId,
        ...(status !== 'all' && { status }),
        ...(priority && { priority }),
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return NextResponse.json({ ideas });
  } catch (error: any) {
    console.error('Error fetching ideas:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch ideas' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/ideas - Create a new content idea
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Authorization required' }, { status: 401 });
    }

    const token = authHeader.replace(/^Bearer\s+/i, '');
    const payload = verifyToken(token);
    if (!payload?.userId) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const body = await req.json();
    const { topic, notes, tags, priority, scheduledFor } = body;

    if (!topic || topic.trim().length === 0) {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 });
    }

    const idea = await prisma.content_ideas.create({
      data: {
        id: crypto.randomUUID(),
        user_id: payload.userId,
        topic: topic.trim(),
        notes: notes?.trim() || null,
        tags: tags || [],
        priority: priority || 'medium',
        status: 'active',
        scheduled_for: scheduledFor ? new Date(scheduledFor) : null,
        updated_at: new Date(),
      },
    });

    return NextResponse.json({ idea }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating idea:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create idea' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/ideas - Delete an idea
 */
export async function DELETE(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Authorization required' }, { status: 401 });
    }

    const token = authHeader.replace(/^Bearer\s+/i, '');
    const payload = verifyToken(token);
    if (!payload?.userId) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const ideaId = searchParams.get('id');

    if (!ideaId) {
      return NextResponse.json({ error: 'Idea ID is required' }, { status: 400 });
    }

    // Verify ownership
    const idea = await prisma.content_ideas.findFirst({
      where: {
        id: ideaId,
        user_id: payload.userId,
      },
    });

    if (!idea) {
      return NextResponse.json({ error: 'Idea not found' }, { status: 404 });
    }

    // Soft delete
    await prisma.content_ideas.update({
      where: { id: ideaId },
      data: {
        status: 'deleted',
        updated_at: new Date(),
      },
    });

    return NextResponse.json({ success: true, message: 'Idea deleted' });
  } catch (error: any) {
    console.error('Error deleting idea:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to delete idea' },
      { status: 500 }
    );
  }
}
