import { prisma } from '@/lib/prisma';
import { authorName } from '@/lib/blog/content';
import { absoluteUrl, SITE_NAME } from '@/lib/site';

export const dynamic = 'force-dynamic';

function xml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip characters that are invalid in XML 1.0.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

/** RSS 2.0 feed of published posts, linked from the blog pages via <link rel="alternate">. */
export async function GET() {
  const posts = await prisma.blogs.findMany({
    where: { published: true },
    orderBy: { created_at: 'desc' },
    take: 50,
    select: {
      title: true,
      slug: true,
      excerpt: true,
      image_type: true,
      created_at: true,
      users: { select: { name: true, email: true } },
    },
  });

  const blogUrl = absoluteUrl('/blog');
  const items = posts
    .map((post) => {
      const url = absoluteUrl(`/blog/${post.slug}`);
      const image = post.image_type
        ? `\n      <enclosure url="${xml(absoluteUrl(`/api/blogs/${post.slug}/image`))}" type="${xml(post.image_type)}" length="0" />`
        : '';
      return `
    <item>
      <title>${xml(post.title)}</title>
      <link>${xml(url)}</link>
      <guid isPermaLink="true">${xml(url)}</guid>
      <description>${xml(post.excerpt)}</description>
      <pubDate>${post.created_at.toUTCString()}</pubDate>
      <dc:creator>${xml(authorName(post.users))}</dc:creator>${image}
    </item>`;
    })
    .join('');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${xml(`${SITE_NAME} Blog`)}</title>
    <link>${xml(blogUrl)}</link>
    <description>Guides and practical advice on writing, formatting and publishing LinkedIn content.</description>
    <language>en-us</language>
    <atom:link href="${xml(absoluteUrl('/blog/feed.xml'))}" rel="self" type="application/rss+xml" />${
      posts[0] ? `\n    <lastBuildDate>${posts[0].created_at.toUTCString()}</lastBuildDate>` : ''
    }${items}
  </channel>
</rss>`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
