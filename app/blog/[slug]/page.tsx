import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ArrowLeft, Clock } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ArticleBody from '@/components/blog/ArticleBody';
import ReadingProgress from '@/components/blog/ReadingProgress';
import TableOfContents from '@/components/blog/TableOfContents';
import { prisma } from '@/lib/prisma';
import { authorName, formatPublishDate, parseArticle } from '@/lib/blog/content';

export const dynamic = 'force-dynamic';

// Shared by generateMetadata and the page so the post is fetched once per request.
const getBlog = cache(async (slug: string) =>
  prisma.blogs.findUnique({
    where: { slug, published: true },
    select: {
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      image_type: true,
      created_at: true,
      users: { select: { name: true, email: true } },
    },
  })
);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const blog = await getBlog((await params).slug);
  if (!blog) return { title: 'Post not found | HookedIn' };
  const image = blog.image_type ? `/api/blogs/${blog.slug}/image` : undefined;
  return {
    title: `${blog.title} | HookedIn Blog`,
    description: blog.excerpt,
    alternates: { canonical: `/blog/${blog.slug}` },
    openGraph: {
      type: 'article',
      title: blog.title,
      description: blog.excerpt,
      publishedTime: blog.created_at.toISOString(),
      images: image ? [image] : undefined,
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title: blog.title, description: blog.excerpt },
  };
}

export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const blog = await getBlog(slug);
  if (!blog) notFound();

  const { tokens, headings, readingMinutes } = parseArticle(blog.content);
  const author = authorName(blog.users);
  const showToc = headings.length >= 2;

  return (
    <>
      <ReadingProgress targetId="article-body" />
      <Header />

      <main className="min-h-screen bg-white dark:bg-[#0b0f17]">
        <article className="px-6 pb-24 pt-32">
          <div className="mx-auto max-w-6xl">
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0a66c2] dark:text-zinc-400 dark:hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              All posts
            </Link>

            <header className="mt-10 max-w-3xl">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-zinc-500 dark:text-zinc-400">
                <time dateTime={blog.created_at.toISOString()}>{formatPublishDate(blog.created_at)}</time>
                <span aria-hidden className="h-1 w-1 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" aria-hidden />
                  {readingMinutes} min read
                </span>
              </div>
              <h1 className="mt-4 text-4xl font-semibold leading-[1.1] tracking-tight text-zinc-950 text-balance sm:text-5xl dark:text-white">
                {blog.title}
              </h1>
              <p className="mt-5 text-lg leading-8 text-zinc-600 text-pretty sm:text-xl dark:text-zinc-400">{blog.excerpt}</p>
              <div className="mt-8 flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-sm font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  {author.charAt(0).toUpperCase()}
                </span>
                <div className="text-sm">
                  <p className="font-medium text-zinc-900 dark:text-white">{author}</p>
                  <p className="text-zinc-500 dark:text-zinc-400">HookedIn</p>
                </div>
              </div>
            </header>

            {blog.image_type && (
              <div className="mt-12 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
                <Image
                  src={`/api/blogs/${blog.slug}/image`}
                  alt=""
                  width={1600}
                  height={900}
                  priority
                  sizes="(min-width: 1152px) 1152px, 100vw"
                  className="aspect-[16/9] h-auto w-full object-cover"
                />
              </div>
            )}

            <div className={`mt-14 ${showToc ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_220px] lg:gap-16' : ''}`}>
              <div id="article-body" className="mx-auto w-full max-w-[68ch] lg:mx-0">
                <ArticleBody tokens={tokens} />

                <footer className="mt-16 flex flex-col gap-6 border-t border-zinc-200 pt-8 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    Written by <span className="font-medium text-zinc-900 dark:text-white">{author}</span> ·{' '}
                    {formatPublishDate(blog.created_at)}
                  </p>
                  <Link
                    href="/blog"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0a66c2] hover:text-[#004182] dark:text-[#60a5fa] dark:hover:text-[#93c5fd]"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden />
                    Read more articles
                  </Link>
                </footer>
              </div>

              {showToc && (
                <aside className="hidden lg:block">
                  <div className="sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto pb-8">
                    <TableOfContents headings={headings} />
                  </div>
                </aside>
              )}
            </div>
          </div>
        </article>
      </main>

      <Footer />
    </>
  );
}
