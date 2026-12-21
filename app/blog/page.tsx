import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { Calendar, User } from 'lucide-react';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

async function getPublishedBlogs() {
  const blogs = await prisma.blogs.findMany({
    where: { published: true },
    orderBy: { created_at: 'desc' },
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      image_type: true,
      created_at: true,
      users: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });
  return blogs;
}

export default async function BlogPage() {
  const blogs = await getPublishedBlogs();

  return (
    <>
      <Header />
      
      <div className="min-h-screen bg-white dark:bg-[#0b0f17]">
        <section className="pt-32 pb-20 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h1 className="text-5xl md:text-6xl font-bold tracking-tight mb-6 text-[#0f172a] dark:text-white">
                Blog
              </h1>
              <p className="text-xl text-[#64748b] dark:text-[#94a3b8] max-w-2xl mx-auto">
                Tips, insights, and best practices for creating engaging LinkedIn content
              </p>
            </div>

            {blogs.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-[#64748b] dark:text-[#94a3b8] text-lg">
                  No blog posts yet. Check back soon!
                </p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {blogs.map((blog) => (
                  <Link
                    key={blog.id}
                    href={`/blog/${blog.slug}`}
                    className="group bg-[#ffffff] dark:bg-[#161f30] rounded-2xl overflow-hidden border border-[#64748b]/20 hover:border-[#0a66c2]/50 transition-all hover:shadow-xl hover:-translate-y-1"
                  >
                    {blog.image_type && (
                      <div className="aspect-video overflow-hidden">
                        <img
                          src={`/api/blogs/${blog.slug}/image`}
                          alt={blog.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    )}
                    <div className="p-6">
                      <h2 className="text-2xl font-bold text-[#0f172a] dark:text-white mb-3 group-hover:text-[#0a66c2] transition-colors">
                        {blog.title}
                      </h2>
                      <p className="text-[#64748b] dark:text-[#94a3b8] mb-4 line-clamp-3">
                        {blog.excerpt}
                      </p>
                      <div className="flex items-center gap-4 text-sm text-[#64748b] dark:text-[#94a3b8]">
                        <div className="flex items-center gap-1">
                          <User className="w-4 h-4" />
                          <span>{blog.users.name || blog.users.email.split('@')[0]}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span>{new Date(blog.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <Footer />
    </>
  );
}
