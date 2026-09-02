import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyAdmin } from '@/lib/admin-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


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
        default_tone: true,
        role: true,
        is_active: true,
        created_at: true,
        last_login_at: true,
        _count: {
          select: { posts: true },
        },
      },
    });

    csv = 'Email,Name,Niche,Tone,Role,Status,Posts,Created,Last Login\n';
    csv += users.map((u: any) => 
      `${u.email},"${u.name || ''}",${u.niche || ''},${u.default_tone || ''},${u.role},${u.is_active ? 'Active' : 'Inactive'},${u._count.posts},${u.created_at.toISOString()},${u.last_login_at?.toISOString() || ''}`
    ).join('\n');
  } else if (type === 'posts') {
    const posts = await prisma.posts.findMany({
      select: {
        users: { select: { email: true } },
        post_type: true,
        tone: true,
        created_at: true,
      },
      orderBy: { created_at: 'desc' },
    });

    csv = 'User Email,Post Type,Tone,Created\n';
    csv += posts.map((p: any) => 
      `${p.users.email},${p.post_type || ''},${p.tone || ''},${p.created_at.toISOString()}`
    ).join('\n');
  }

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="${type}-export-${Date.now()}.csv"`,
    },
  });
}

