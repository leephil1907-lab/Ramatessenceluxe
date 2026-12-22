import React, { useEffect, useState } from 'react';
import { ArrowRight, Clock } from 'lucide-react';
import type { BlogPost } from '../lib/types';
import { apiFetch, formatDateNice } from '../lib/api';
import { Link } from '../lib/router';
import { usePageMeta } from '../lib/store';

export const BlogPage: React.FC = () => {
  usePageMeta('The Ramat Journal — Fragrance Guides & Notes', 'Expert perfume guides from Ramat Essence Luxe: how to wear perfume in Nigerian weather, oud vs musk vs amber, and gifting tips.');
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ posts: BlogPost[] }>('/api/posts')
      .then((r) => setPosts(Array.isArray(r.posts) ? r.posts : []))
      .catch((err) => setError(err.message || 'Could not load articles.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <section className="bg-gradient-to-br from-[#fff4cf] via-[#fffaf0] to-white text-ink border-b border-[#efdfba] px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-[1360px]">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-gold">Scent Notes, Craft &amp; Care</p>
          <h1 className="mt-4 font-editorial text-5xl font-bold sm:text-6xl">The Ramat Journal</h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
            Thoughtful guides on choosing long-lasting scents for Nigeria’s weather, layering perfume oils, and finding gifts that truly impress.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1360px] px-5 py-14 sm:px-8 lg:px-10">
        {loading ? (
          <div className="grid gap-8 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i}>
                <div className="skeleton-shimmer aspect-[16/11] w-full" />
                <div className="skeleton-shimmer mt-4 h-6 w-4/5" />
                <div className="skeleton-shimmer mt-2 h-12 w-full" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="border border-red-200 bg-red-50 p-8 text-center text-sm text-red-800">{error}</div>
        ) : posts.length === 0 ? (
          <div className="border border-sand bg-cream p-12 text-center text-sm text-stone-600">New articles are being written. Check back soon.</div>
        ) : (
          <div className="grid gap-10 md:grid-cols-3">
            {posts.map((post) => (
              <article key={post.id} className="group flex flex-col">
                <Link to={`/blog/${encodeURIComponent(post.slug)}`} className="block aspect-[16/11] overflow-hidden bg-cream">
                  <img
                    src={post.coverImage || '/assets/brand/share.jpg'}
                    alt={post.coverAlt || post.title}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                </Link>
                <div className="mt-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-gold">
                  <span>{post.category}</span>
                  <span className="text-stone-300">•</span>
                  <span className="inline-flex items-center gap-1 text-stone-500 normal-case tracking-normal"><Clock size={11} /> {post.readingMinutes} min read</span>
                </div>
                <h2 className="mt-2.5 font-editorial text-3xl font-bold leading-tight text-ink transition group-hover:text-gold">
                  <Link to={`/blog/${encodeURIComponent(post.slug)}`}>{post.title}</Link>
                </h2>
                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-stone-600">{post.excerpt || post.metaDescription}</p>
                <div className="mt-auto pt-5 flex items-center justify-between text-xs">
                  <span className="text-stone-400">{formatDateNice(post.publishedAt)}</span>
                  <Link to={`/blog/${encodeURIComponent(post.slug)}`} className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-ink hover:text-gold">
                    Read Guide <ArrowRight size={13} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
