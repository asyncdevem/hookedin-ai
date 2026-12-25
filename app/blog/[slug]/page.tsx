import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ArrowLeft, ChevronRight, Clock } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ArticleBody from '@/components/blog/ArticleBody';
import ReadingProgress from '@/components/blog/ReadingProgress';
import TableOfContents from '@/components/blog/TableOfContents';
import { prisma } from '@/lib/prisma';
import { authorName, formatPublishDate, parseArticle, wordCount } from '@/lib/blog/content';
import { absoluteUrl, jsonLd, organizationJsonLd, SITE_LOGO_PATH, SITE_NAME } from '@/lib/site';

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
      updated_at: true,
      users: { select: { name: true, email: true } },
    },
  })
);

/** Search snippets are cut around 155-160 characters; trim on a word boundary. */
function metaDescription(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).trimEnd()}…`;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const blog = await getBlog((await params).slug);
  if (!blog) return { title: 'Post not found', robots: { index: false, follow: true } };

  const url = `/blog/${blog.slug}`;
  const description = metaDescription(blog.excerpt);
  const author = authorName(blog.users);
  const images = blog.image_type
    ? [{ url: `/api/blogs/${blog.slug}/image`, width: 1600, height: 900, alt: blog.title }]
    : [{ url: SITE_LOGO_PATH, alt: SITE_NAME }];

  return {
    title: blog.title,
    description,
    authors: [{ name: author }],
    alternates: {
      canonical: url,
      types: { 'application/rss+xml': [{ url: '/blog/feed.xml', title: `${SITE_NAME} Blog` }] },
    },
    robots: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
    openGraph: {
      type: 'article',
      url,
      siteName: SITE_NAME,
      title: blog.title,
      description,
      publishedTime: blog.created_at.toISOString(),
      modifiedTime: blog.updated_at.toISOString(),
      authors: [author],
      section: 'LinkedIn content',
      images,
    },
    twitter: {
      card: blog.image_type ? 'summary_large_image' : 'summary',
      title: blog.title,
      description,
      images: images.map((image) => image.url),
    },
  };
}

function articleJsonLd(
  blog: NonNullable<Awaited<ReturnType<typeof getBlog>>>,
  wordCount: number,
  readingMinutes: number
) {
  const url = absoluteUrl(`/blog/${blog.slug}`);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: blog.title.slice(0, 110),
        description: blog.excerpt,
        url,
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        image: blog.image_type ? [absoluteUrl(`/api/blogs/${blog.slug}/image`)] : [absoluteUrl(SITE_LOGO_PATH)],
        datePublished: blog.created_at.toISOString(),
        dateModified: blog.updated_at.toISOString(),
        author: { '@type': 'Person', name: authorName(blog.users) },
        publisher: organizationJsonLd(),
        isPartOf: { '@type': 'Blog', '@id': `${absoluteUrl('/blog')}#blog`, name: `${SITE_NAME} Blog` },
        inLanguage: 'en-US',
        wordCount,
        timeRequired: `PT${readingMinutes}M`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: absoluteUrl('/blog') },
          { '@type': 'ListItem', position: 3, name: blog.title, item: url },
        ],
      },
    ],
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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(articleJsonLd(blog, wordCount(blog.content), readingMinutes)) }}
      />
      <ReadingProgress targetId="article-body" />
      <Header />

      <main className="min-h-screen bg-white dark:bg-[#0b0f17]">
        <article className="px-6 pb-24 pt-32">
          <div className="mx-auto max-w-6xl">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                <li>
                  <Link href="/" className="rounded transition-colors hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a66c2] dark:hover:text-white">
                    Home
                  </Link>
                </li>
                <li aria-hidden><ChevronRight className="h-3.5 w-3.5" /></li>
                <li>
                  <Link href="/blog" className="rounded transition-colors hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a66c2] dark:hover:text-white">
                    Blog
                  </Link>
                </li>
                <li aria-hidden><ChevronRight className="h-3.5 w-3.5" /></li>
                <li aria-current="page" className="max-w-[16rem] truncate text-zinc-700 sm:max-w-md dark:text-zinc-300">
                  {blog.title}
                </li>
              </ol>
            </nav>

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
                  alt={blog.title}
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
