import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  try {
    const blog = await prisma.blogs.findUnique({
      where: { slug },
      select: {
        cover_image: true,
        image_type: true,
      },
    });

    if (!blog || !blog.cover_image || !blog.image_type) {
      return new NextResponse('Image not found', { status: 404 });
    }

    return new NextResponse(blog.cover_image, {
      headers: {
        'Content-Type': blog.image_type,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('Error serving image:', error);
    return new NextResponse('Internal server error', { status: 500 });
  }
}
