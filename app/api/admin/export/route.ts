import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyAdmin } from '@/lib/admin-auth';

export async function GET(req: NextRequest) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'users';

  let csv = '';

  if (type === 'users') {
    const users = await prisma.users.findMany({
      select: {
        email: true,
        name: true,
        niche: true,
        defaultTone: true,
        role: true,
        isActive: true,
        createdAt: true,
        lastLoginAt: true,
        _count: {
          select: { posts: true },
        },
      },
    });

    csv = 'Email,Name,Niche,Tone,Role,Status,Posts,Created,Last Login\n';
    csv += users.map((u: any) => 
      `${u.email},"${u.name || ''}",${u.niche || ''},${u.defaultTone || ''},${u.role},${u.isActive ? 'Active' : 'Inactive'},${u._count.posts},${u.createdAt.toISOString()},${u.lastLoginAt?.toISOString() || ''}`
    ).join('\n');
  } else if (type === 'posts') {
    const posts = await prisma.posts.findMany({
      select: {
        user: { select: { email: true } },
        postType: true,
        tone: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    csv = 'User Email,Post Type,Tone,Created\n';
    csv += posts.map((p: any) => 
      `${p.user.email},${p.postType || ''},${p.tone || ''},${p.createdAt.toISOString()}`
    ).join('\n');
  }

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="${type}-export-${Date.now()}.csv"`,
    },
  });
}

