import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';
import { absoluteUrl } from '@/lib/site';

// Rebuilt on request so newly published posts appear without a redeploy.
export const dynamic = 'force-dynamic';

const STATIC_PAGES: { path: string; changeFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly'; priority: number }[] = [
  { path: '/', changeFrequency: 'weekly', priority: 1 },
  { path: '/blog', changeFrequency: 'daily', priority: 0.9 },
  { path: '/format', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/mcp', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/about', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/contact', changeFrequency: 'yearly', priority: 0.4 },
  { path: '/privacy', changeFrequency: 'yearly', priority: 0.2 },
  { path: '/terms', changeFrequency: 'yearly', priority: 0.2 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await prisma.blogs
    .findMany({
      where: { published: true },
      orderBy: { created_at: 'desc' },
      select: { slug: true, updated_at: true, image_type: true },
    })
    .catch(() => []);

  const latestPost = posts.reduce<Date | undefined>(
    (latest, post) => (!latest || post.updated_at > latest ? post.updated_at : latest),
    undefined
  );

  return [
    ...STATIC_PAGES.map((page) => ({
      url: absoluteUrl(page.path),
      changeFrequency: page.changeFrequency,
      priority: page.priority,
      ...(page.path === '/blog' && latestPost ? { lastModified: latestPost } : {}),
    })),
    ...posts.map((post) => ({
      url: absoluteUrl(`/blog/${post.slug}`),
      lastModified: post.updated_at,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
      ...(post.image_type ? { images: [absoluteUrl(`/api/blogs/${post.slug}/image`)] } : {}),
    })),
  ];
}
