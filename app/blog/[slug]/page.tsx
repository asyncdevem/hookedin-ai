import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { Calendar, User, ArrowLeft } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';

async function getBlog(slug: string) {
  const blog = await prisma.blog.findUnique({
    where: { slug, published: true },
    include: {
      author: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });
  return blog;
}

export default async function BlogDetailPage({ params }: { params: { slug: string } }) {
  const blog = await getBlog(params.slug);

  if (!blog) {
    notFound();
  }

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

            {blog.coverImage && (
              <div className="aspect-video rounded-2xl overflow-hidden mb-8">
                <img
                  src={blog.coverImage}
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
                  <span>{blog.author.name || blog.author.email.split('@')[0]}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  <span>{new Date(blog.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}</span>
                </div>
              </div>
            </header>

            <div className="prose prose-lg max-w-none">
              <div className="text-[#2B2B6F] dark:text-white leading-relaxed whitespace-pre-wrap">
                {blog.content}
              </div>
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
