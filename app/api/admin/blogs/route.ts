import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyAdmin, logActivity } from '@/lib/admin-auth';
import { createBlog, createBlogSchema, ensureUniqueSlug, slugify } from '@/lib/blogs';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


export async function POST(req: NextRequest) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    
    const data = createBlogSchema.parse({
      title: formData.get('title'),
      slug: formData.get('slug') || undefined,
      excerpt: formData.get('excerpt'),
      content: formData.get('content'),
      published: formData.get('published') === 'true',
    });

    const coverImageFile = formData.get('coverImage') as File | null;
    let coverImageBuffer: Uint8Array<ArrayBuffer> | null = null;
    let imageType: string | null = null;

    if (coverImageFile) {
      coverImageBuffer = new Uint8Array(await coverImageFile.arrayBuffer());
      imageType = coverImageFile.type;
    }

    const blog = await createBlog(adminId, data);
    if (coverImageBuffer) {
      await prisma.blogs.update({
        where: { id: blog.id },
        data: { cover_image: coverImageBuffer, image_type: imageType },
      });
    }

    await logActivity(adminId, 'create_blog', { blogId: blog.id }, req);

    return NextResponse.json(blog);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    console.error('Blog creation error:', error);
    return NextResponse.json({ error: 'Failed to create blog' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const blogs = await prisma.blogs.findMany({
    orderBy: { created_at: 'desc' },
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      image_type: true,
      published: true,
      created_at: true,
      updated_at: true,
      users: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });

  return NextResponse.json(blogs);
}

