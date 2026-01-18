import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  try {
    const blog = await prisma.blog.findUnique({
      where: { slug },
      select: {
        coverImage: true,
        imageType: true,
      },
    });

    if (!blog || !blog.coverImage || !blog.imageType) {
      return new NextResponse('Image not found', { status: 404 });
    }

    return new NextResponse(blog.coverImage, {
      headers: {
        'Content-Type': blog.imageType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('Error serving image:', error);
    return new NextResponse('Internal server error', { status: 500 });
  }
}
