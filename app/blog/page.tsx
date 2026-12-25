import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, FileText } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { prisma } from '@/lib/prisma';
import { authorName, formatPublishDate, readingMinutes } from '@/lib/blog/content';
import { absoluteUrl, jsonLd, organizationJsonLd, SITE_LOGO_PATH, SITE_NAME } from '@/lib/site';

export const dynamic = 'force-dynamic';

const BLOG_DESCRIPTION =
  'Guides and practical advice on writing, formatting and publishing LinkedIn posts that people actually read.';

export const metadata: Metadata = {
  title: 'Blog: LinkedIn Writing and Formatting Guides',
  description: BLOG_DESCRIPTION,
  alternates: {
    canonical: '/blog',
    types: { 'application/rss+xml': [{ url: '/blog/feed.xml', title: `${SITE_NAME} Blog` }] },
  },
  openGraph: {
    type: 'website',
    url: '/blog',
    siteName: SITE_NAME,
    title: `${SITE_NAME} Blog`,
    description: BLOG_DESCRIPTION,
    images: [{ url: SITE_LOGO_PATH, alt: SITE_NAME }],
  },
  twitter: { card: 'summary', title: `${SITE_NAME} Blog`, description: BLOG_DESCRIPTION },
};

function blogJsonLd(posts: BlogCard[]) {
  const blogUrl = absoluteUrl('/blog');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Blog',
        '@id': `${blogUrl}#blog`,
        name: `${SITE_NAME} Blog`,
        description: BLOG_DESCRIPTION,
        url: blogUrl,
        inLanguage: 'en-US',
        publisher: organizationJsonLd(),
        blogPost: posts.map((post) => ({
          '@type': 'BlogPosting',
          '@id': `${absoluteUrl(`/blog/${post.slug}`)}#article`,
          headline: post.title.slice(0, 110),
          description: post.excerpt,
          url: absoluteUrl(`/blog/${post.slug}`),
          datePublished: post.created_at.toISOString(),
          dateModified: post.updated_at.toISOString(),
          author: { '@type': 'Person', name: authorName(post.users) },
          ...(post.image_type ? { image: absoluteUrl(`/api/blogs/${post.slug}/image`) } : {}),
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: blogUrl },
        ],
      },
    ],
  };
}

async function getPublishedBlogs() {
  const blogs = await prisma.blogs.findMany({
    where: { published: true },
    orderBy: { created_at: 'desc' },
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      image_type: true,
      created_at: true,
      updated_at: true,
      users: { select: { name: true, email: true } },
    },
  });
  return blogs.map(({ content, ...blog }) => ({ ...blog, minutes: readingMinutes(content) }));
}

type BlogCard = Awaited<ReturnType<typeof getPublishedBlogs>>[number];

function Meta({ blog }: { blog: BlogCard }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-zinc-500 dark:text-zinc-400">
      <time dateTime={blog.created_at.toISOString()}>{formatPublishDate(blog.created_at)}</time>
      <span aria-hidden className="h-1 w-1 rounded-full bg-zinc-300 dark:bg-zinc-700" />
      <span>{blog.minutes} min read</span>
    </div>
  );
}

function Cover({ blog, sizes, priority = false }: { blog: BlogCard; sizes: string; priority?: boolean }) {
  if (!blog.image_type) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-zinc-50 dark:bg-zinc-900">
        <FileText className="h-8 w-8 text-zinc-300 dark:text-zinc-700" aria-hidden />
      </div>
    );
  }
  return (
    <Image
      src={`/api/blogs/${blog.slug}/image`}
      alt=""
      fill
      sizes={sizes}
      priority={priority}
      className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
    />
  );
}

function FeaturedPost({ blog }: { blog: BlogCard }) {
  return (
    <Link
      href={`/blog/${blog.slug}`}
      className="group grid overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-colors hover:border-zinc-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0a66c2] md:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700"
    >
      <div className="relative aspect-[16/9] overflow-hidden border-b border-zinc-200 md:aspect-auto md:min-h-[340px] md:border-b-0 md:border-r dark:border-zinc-800">
        <Cover blog={blog} sizes="(min-width: 768px) 50vw, 100vw" priority />
      </div>
      <div className="flex flex-col justify-center p-8 lg:p-12">
        <span className="w-fit rounded-full border border-[#0a66c2]/20 bg-[#0a66c2]/[0.06] px-2.5 py-0.5 text-xs font-medium text-[#0a66c2] dark:border-[#3b82f6]/30 dark:bg-[#3b82f6]/10 dark:text-[#60a5fa]">
          Latest
        </span>
        <h2 className="mt-5 text-3xl font-semibold leading-tight tracking-tight text-zinc-950 text-balance lg:text-4xl dark:text-white">
          {blog.title}
        </h2>
        <p className="mt-4 line-clamp-3 text-base leading-7 text-zinc-600 dark:text-zinc-400">{blog.excerpt}</p>
        <div className="mt-8 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-zinc-900 dark:text-white">{authorName(blog.users)}</p>
            <Meta blog={blog} />
          </div>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 transition-colors group-hover:border-[#0a66c2] group-hover:text-[#0a66c2] dark:border-zinc-800 dark:text-zinc-400 dark:group-hover:border-[#3b82f6] dark:group-hover:text-[#60a5fa]">
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

function PostCard({ blog }: { blog: BlogCard }) {
  return (
    <Link
      href={`/blog/${blog.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-colors hover:border-zinc-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0a66c2] dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700"
    >
      <div className="relative aspect-[16/9] overflow-hidden border-b border-zinc-200 dark:border-zinc-800">
        <Cover blog={blog} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <Meta blog={blog} />
        <h3 className="mt-3 text-lg font-semibold leading-snug tracking-tight text-zinc-950 transition-colors group-hover:text-[#0a66c2] dark:text-white dark:group-hover:text-[#60a5fa]">
          {blog.title}
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{blog.excerpt}</p>
        <p className="mt-auto pt-6 text-sm font-medium text-zinc-900 dark:text-zinc-200">{authorName(blog.users)}</p>
      </div>
    </Link>
  );
}

export default async function BlogIndexPage() {
  const posts = await getPublishedBlogs();
  const [featured, ...rest] = posts;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(blogJsonLd(posts)) }} />
      <Header />
      <main className="min-h-screen bg-white dark:bg-[#0b0f17]">
        <section className="px-6 pb-24 pt-32">
          <div className="mx-auto max-w-6xl">
            <header className="max-w-2xl">
              <h1 className="text-4xl font-semibold tracking-tight text-zinc-950 sm:text-5xl dark:text-white">The HookedIn Blog</h1>
              <p className="mt-4 text-lg leading-8 text-zinc-600 dark:text-zinc-400">
                Practical guides on writing, formatting and publishing LinkedIn posts that people actually read.
              </p>
            </header>

            {!featured ? (
              <div className="mt-16 rounded-2xl border border-dashed border-zinc-300 px-6 py-20 text-center dark:border-zinc-700">
                <FileText className="mx-auto h-8 w-8 text-zinc-400" aria-hidden />
                <p className="mt-4 font-medium text-zinc-900 dark:text-white">No posts yet</p>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">New articles will show up here.</p>
              </div>
            ) : (
              <>
                <div className="mt-14">
                  <FeaturedPost blog={featured} />
                </div>
                {rest.length > 0 && (
                  <div className="mt-20">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">More articles</h2>
                    <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {rest.map((blog) => (
                        <PostCard key={blog.id} blog={blog} />
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
