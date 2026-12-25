import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyAdmin, logActivity } from '@/lib/admin-auth';
import { createBlog, createBlogSchema } from '@/lib/blogs';
import { validateBlogImage } from '@/lib/safe-blog-image';
import { readLimitedFormData, RequestBodyTooLargeError } from '@/lib/request-body';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


export async function POST(req: NextRequest) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'multipart/form-data') {
    return NextResponse.json({ error: 'Content-Type must be multipart/form-data' }, { status: 415 });
  }

  try {
    const formData = await readLimitedFormData(req, 6 * 1024 * 1024);
    
    const data = createBlogSchema.parse({
      title: formData.get('title'),
      slug: formData.get('slug') || undefined,
      excerpt: formData.get('excerpt'),
      content: formData.get('content'),
      published: formData.get('published') === 'true',
    });

    const coverImageEntry = formData.get('coverImage');
    if (coverImageEntry !== null && !(coverImageEntry instanceof File)) {
      return NextResponse.json({ error: 'Cover image must be a file.' }, { status: 400 });
    }
    const coverImageFile = coverImageEntry;
    let coverImage: { bytes: Uint8Array<ArrayBuffer>; imageType: string } | undefined;

    if (coverImageFile) {
      if (coverImageFile.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: 'Cover image must be 5 MB or smaller.' }, { status: 400 });
      }
      const bytes = new Uint8Array(await coverImageFile.arrayBuffer());
      try {
        coverImage = { bytes, imageType: await validateBlogImage(bytes) };
      } catch {
        return NextResponse.json({ error: 'Cover image must be a valid JPEG, PNG, GIF, or WebP file.' }, { status: 400 });
      }
    }

    const blog = await createBlog(adminId, data, coverImage);

    await logActivity(adminId, 'create_blog', { blogId: blog.id }, req);

    return NextResponse.json(blog);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json({ error: 'Request body must be 6 MB or smaller.' }, { status: 413 });
    }
    if (error instanceof TypeError) {
      return NextResponse.json({ error: 'Invalid multipart request.' }, { status: 400 });
    }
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

