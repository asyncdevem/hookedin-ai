import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

export const createBlogSchema = z.object({
  title: z.string().trim().min(1).max(300),
  slug: z.string().trim().min(1).max(200).optional(),
  excerpt: z.string().trim().min(1).max(1000),
  content: z.string().trim().min(1),
  published: z.boolean().default(false),
});

export const updateBlogSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  slug: z.string().trim().min(1).max(200).optional(),
  excerpt: z.string().trim().min(1).max(1000).optional(),
  content: z.string().trim().min(1).optional(),
  published: z.boolean().optional(),
});

export const adminBlogSelect = {
  id: true,
  title: true,
  slug: true,
  excerpt: true,
  content: true,
  image_type: true,
  published: true,
  created_at: true,
  updated_at: true,
  users: { select: { name: true, email: true } },
} as const;

type AdminBlogRow = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | null;
  image_type: string | null;
  published: boolean;
  created_at: Date;
  updated_at: Date;
  users: { name: string | null; email: string } | null;
};

// The admin UI expects camelCase fields and an `author` object.
export function toAdminBlog(blog: AdminBlogRow) {
  return {
    id: blog.id,
    title: blog.title,
    slug: blog.slug,
    excerpt: blog.excerpt,
    content: blog.content,
    imageType: blog.image_type,
    published: blog.published,
    createdAt: blog.created_at,
    updatedAt: blog.updated_at,
    author: { name: blog.users?.name ?? null, email: blog.users?.email ?? '' },
  };
}

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200);
}

export async function ensureUniqueSlug(slug: string, excludeId?: string): Promise<string> {
  const normalized = slugify(slug);
  if (!normalized) throw new z.ZodError([]);

  let candidate = normalized;
  let suffix = 2;
  while (await prisma.blogs.findFirst({
    where: { slug: candidate, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true },
  })) {
    candidate = `${normalized}-${suffix++}`;
  }
  return candidate;
}

export async function createBlog(
  adminId: string,
  input: z.input<typeof createBlogSchema>,
  image?: { bytes: Uint8Array<ArrayBuffer>; imageType: string }
) {
  const data = createBlogSchema.parse(input);
  const slug = await ensureUniqueSlug(data.slug || slugify(data.title));
  return prisma.blogs.create({
    data: {
      id: crypto.randomUUID(),
      title: data.title,
      slug,
      excerpt: data.excerpt,
      content: data.content,
      published: data.published,
      cover_image: image?.bytes ?? null,
      image_type: image?.imageType ?? null,
      author_id: adminId,
      updated_at: new Date(),
    },
  });
}

export async function updateBlog(
  id: string,
  input: z.input<typeof updateBlogSchema>,
  image?: { bytes: Uint8Array<ArrayBuffer>; imageType: string } | null
) {
  const data = updateBlogSchema.parse(input);
  const updateData: Record<string, unknown> = { ...data };
  if (data.slug) updateData.slug = await ensureUniqueSlug(data.slug, id);
  if (image) {
    updateData.cover_image = image.bytes;
    updateData.image_type = image.imageType;
  } else if (image === null) {
    updateData.cover_image = null;
    updateData.image_type = null;
  }
  updateData.updated_at = new Date();
  return prisma.blogs.update({ where: { id }, data: updateData });
}
