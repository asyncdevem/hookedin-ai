import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyAdmin, logActivity } from '@/lib/admin-auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const createBlogSchema = z.object({
  title: z.string().min(1),
  slug: z.string().min(1),
  excerpt: z.string().min(1),
  content: z.string().min(1),
  published: z.string().transform(val => val === 'true'),
});

export async function POST(req: NextRequest) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    
    const data = createBlogSchema.parse({
      title: formData.get('title'),
      slug: formData.get('slug'),
      excerpt: formData.get('excerpt'),
      content: formData.get('content'),
      published: formData.get('published'),
    });

    const coverImageFile = formData.get('coverImage') as File | null;
    let coverImageBuffer: Buffer | null = null;
    let imageType: string | null = null;

    if (coverImageFile) {
      const bytes = await coverImageFile.arrayBuffer();
      coverImageBuffer = Buffer.from(bytes);
      imageType = coverImageFile.type;
    }

    const blog = await prisma.blogs.create({
      data: {
        id: crypto.randomUUID(),
        ...data,
        cover_image: coverImageBuffer as any,
        image_type: imageType,
        author_id: adminId,
        updated_at: new Date(),
      },
    });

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

