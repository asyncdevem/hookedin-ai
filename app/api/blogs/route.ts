import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest) {
  const blogs = await prisma.blogs.findMany({
    where: { published: true },
    orderBy: { created_at: 'desc' },
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      cover_image: true,
      created_at: true,
      users: {
        select: {
          name: true,
        },
      },
    },
  });

  return NextResponse.json(blogs);
}

