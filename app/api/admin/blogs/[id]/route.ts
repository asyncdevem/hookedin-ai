import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyAdmin, logActivity } from '@/lib/admin-auth';

const updateBlogSchema = z.object({
  title: z.string().optional(),
  slug: z.string().optional(),
  excerpt: z.string().optional(),
  content: z.string().optional(),
  published: z.string().transform(val => val === 'true').optional(),
  removeImage: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const blog = await prisma.blog.findUnique({
    where: { id },
    include: {
      author: {
        select: {
          name: true,
          email: true,
        },
      },
    },
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      imageType: true,
      published: true,
      createdAt: true,
      updatedAt: true,
      author: true,
    },
  });

  if (!blog) {
    return NextResponse.json({ error: 'Blog not found' }, { status: 404 });
  }

  return NextResponse.json(blog);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const formData = await req.formData();
    
    const data = updateBlogSchema.parse({
      title: formData.get('title'),
      slug: formData.get('slug'),
      excerpt: formData.get('excerpt'),
      content: formData.get('content'),
      published: formData.get('published'),
      removeImage: formData.get('removeImage'),
    });

    const coverImageFile = formData.get('coverImage') as File | null;
    let updateData: any = {
      title: data.title,
      slug: data.slug,
      excerpt: data.excerpt,
      content: data.content,
      published: data.published,
    };

    // Handle image upload
    if (coverImageFile) {
      const bytes = await coverImageFile.arrayBuffer();
      updateData.coverImage = Buffer.from(bytes);
      updateData.imageType = coverImageFile.type;
    } else if (data.removeImage === 'true') {
      updateData.coverImage = null;
      updateData.imageType = null;
    }

    // Remove undefined values
    Object.keys(updateData).forEach(key => 
      updateData[key] === undefined && delete updateData[key]
    );

    const blog = await prisma.blog.update({
      where: { id },
      data: updateData,
    });

    await logActivity(adminId, 'update_blog', { blogId: id }, req);

    return NextResponse.json(blog);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    console.error('Blog update error:', error);
    return NextResponse.json({ error: 'Failed to update blog' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminId = await verifyAdmin(req);
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  await prisma.blog.delete({ where: { id } });
  await logActivity(adminId, 'delete_blog', { blogId: id }, req);

  return NextResponse.json({ success: true });
}
