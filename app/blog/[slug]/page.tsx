import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { Calendar, User, ArrowLeft } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import { marked } from 'marked';
// sanitize-html is pure JS. isomorphic-dompurify pulled in jsdom, whose ESM-only
// dependencies fail to load in the Vercel runtime (ERR_REQUIRE_ESM).
import sanitizeHtml from 'sanitize-html';

export const dynamic = 'force-dynamic';

async function getBlog(slug: string) {
  const blog = await prisma.blogs.findUnique({
    where: { slug, published: true },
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
  return blog;
}

export default async function BlogDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const blog = await getBlog(slug);

  if (!blog) {
    notFound();
  }

  // Configure marked options
  marked.setOptions({
    breaks: true,
    gfm: true,
  });

  const htmlContent = await marked(blog.content);
  
  // SECURITY: Sanitize HTML to prevent XSS attacks
  // Only listed tags and attributes survive; scripts, styles, iframes and all
  // event-handler attributes are dropped. Links and images must use safe schemes.
  const sanitizedHtml = sanitizeHtml(htmlContent, {
    allowedTags: [
      'p', 'br', 'strong', 'em', 'u', 'strike', 'del', 's',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li',
      'a', 'code', 'pre', 'blockquote',
      'img', 'hr',
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'div', 'span',
    ],
    allowedAttributes: {
      '*': ['class', 'title'],
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'width', 'height'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: ['http', 'https', 'data'] },
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
  });

  return (
    <>
      <Header />
      
      <div className="min-h-screen bg-white dark:bg-[#1a1a2e]">
        <article className="pt-32 pb-20 px-6">
          <div className="max-w-4xl mx-auto">
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 text-[#74739E] hover:text-[#22AEAF] transition-colors mb-8"
            >
              <ArrowLeft className="w-5 h-5" />
              Back to Blog
            </Link>

            {blog.image_type && (
              <div className="aspect-video rounded-2xl overflow-hidden mb-8">
                <img
                  src={`/api/blogs/${blog.slug}/image`}
                  alt={blog.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <header className="mb-8">
              <h1 className="text-4xl md:text-5xl font-bold text-[#2B2B6F] dark:text-white mb-4">
                {blog.title}
              </h1>
              <div className="flex items-center gap-6 text-[#74739E] dark:text-[#9493b8]">
                <div className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  <span>{blog.users.name || blog.users.email.split('@')[0]}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  <span>{new Date(blog.created_at).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}</span>
                </div>
              </div>
            </header>

            <div className="prose prose-lg max-w-none">
              <div 
                className="markdown-content text-[#2B2B6F] dark:text-white leading-relaxed"
                dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
              />
            </div>

            <footer className="mt-12 pt-8 border-t border-[#74739E]/20">
              <Link
                href="/blog"
                className="inline-flex items-center gap-2 text-[#22AEAF] hover:text-[#1d9899] transition-colors font-medium"
              >
                <ArrowLeft className="w-5 h-5" />
                Read more articles
              </Link>
            </footer>
          </div>
        </article>
      </div>

      <Footer />
    </>
  );
}
