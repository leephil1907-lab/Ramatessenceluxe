import React, { useEffect, useState } from 'react';
import { ArrowLeft, Clock } from 'lucide-react';
import type { BlogPost } from '../lib/types';
import { apiFetch, formatDateNice, toParagraphs } from '../lib/api';
import { Link } from '../lib/router';
import { usePageMeta } from '../lib/store';
import { NotFoundPage } from './NotFoundPage';

interface PostSection {
  heading: string;
  paragraphs: string[];
  bullets: string[];
}

function normalizeSections(raw: unknown): PostSection[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    if (typeof item === 'string') {
      const paras = toParagraphs(item);
      return { heading: '', paragraphs: paras, bullets: [] };
    }
    if (item && typeof item === 'object') {
      const obj = item as { heading?: unknown; title?: unknown; paragraphs?: unknown; body?: unknown; bullets?: unknown };
      return {
        heading: String(obj.heading || obj.title || ''),
        paragraphs: toParagraphs(obj.paragraphs ?? obj.body),
        bullets: Array.isArray(obj.bullets) ? obj.bullets.map((b) => String(b || '').trim()).filter(Boolean) : [],
      };
    }
    return { heading: '', paragraphs: [], bullets: [] };
  });
}

export const BlogPostPage: React.FC<{ slug: string }> = ({ slug }) => {
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<'ok' | '404' | 'error'>('ok');

  useEffect(() => {
    setLoading(true);
    setStatus('ok');
    setPost(null);
    apiFetch<BlogPost>(`/api/posts/${encodeURIComponent(slug)}`)
      .then((p) => setPost(p))
      .catch((err: Error & { status?: number }) => {
        setStatus(err.status === 404 ? '404' : 'error');
      })
      .finally(() => setLoading(false));
  }, [slug]);

  usePageMeta(post ? `${post.title} — The Ramat Journal` : 'Journal — Ramat Essence Luxe', post?.metaDescription || post?.excerpt);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 text-center text-sm text-stone-500">Loading article…</div>
    );
  }
  if (status === '404') {
    return <NotFoundPage title="This Story Could Not Be Found" message="This article may have been unpublished or the link has changed. Explore our latest journal entries below." />;
  }
  if (status === 'error' || !post) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="font-editorial text-4xl font-bold">Could not load this article</h1>
        <Link to="/blog" className="mt-6 inline-block text-xs font-bold uppercase tracking-widest text-gold">Back to the Journal</Link>
      </div>
    );
  }

  const intro = toParagraphs(post.intro);
  const sections = normalizeSections(post.sections);
  const conclusion = toParagraphs(post.conclusion);

  return (
    <article className="bg-paper">
      <header className="bg-gradient-to-br from-[#fff4cf] via-[#fffaf0] to-white text-ink border-b border-[#efdfba] px-5 pt-12 pb-16">
        <div className="mx-auto max-w-4xl">
          <Link to="/blog" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-600 hover:text-gold">
            <ArrowLeft size={14} /> Back to The Ramat Journal
          </Link>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.25em] text-gold">{post.category}</p>
          <h1 className="mt-3 font-editorial text-4xl leading-[1.1] font-bold sm:text-5xl lg:text-[56px]">{post.title}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-stone-600">
            <span>{post.author}</span>
            <span>·</span>
            <span>{formatDateNice(post.publishedAt)}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1"><Clock size={12} /> {post.readingMinutes} min read</span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        {post.coverImage && (
          <figure className="-mt-2 mb-10 aspect-[16/10] overflow-hidden bg-cream shadow-lg">
            <img src={post.coverImage} alt={post.coverAlt || post.title} className="h-full w-full object-cover" />
          </figure>
        )}

        <div className="article-body max-w-3xl mx-auto">
          {intro.map((para, i) => (
            <p key={`intro-${i}`} className={`mb-6 text-stone-700 ${i === 0 ? 'font-editorial text-2xl font-semibold leading-relaxed text-ink sm:text-[28px]' : 'text-base'}`}>
              {para}
            </p>
          ))}

          {sections.map((sec, idx) => (
            <section key={`sec-${idx}`} className="mt-10">
              {sec.heading && <h2 className="font-editorial text-3xl font-bold text-ink sm:text-4xl">{sec.heading}</h2>}
              {sec.paragraphs.map((p, pi) => (
                <p key={`p-${pi}`} className="mt-4 text-[16px] leading-[1.85] text-stone-700">{p}</p>
              ))}
              {sec.bullets.length > 0 && (
                <ul className="mt-5 list-disc space-y-2.5 border-l-2 border-gold/40 pl-6 text-[15px] leading-relaxed text-stone-700 marker:text-gold">
                  {sec.bullets.map((b, bi) => <li key={`b-${bi}`}>{b}</li>)}
                </ul>
              )}
            </section>
          ))}

          {conclusion.length > 0 && (
            <aside className="mt-12 border-l-4 border-gold bg-cream p-7">
              <p className="text-xs font-bold uppercase tracking-widest text-gold">Final Thoughts</p>
              {conclusion.map((p, i) => (
                <p key={`c-${i}`} className="mt-3 text-sm leading-[1.85] text-stone-700">{p}</p>
              ))}
            </aside>
          )}

          <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-sand pt-8 text-center sm:flex-row sm:text-left">
            <p className="font-editorial text-2xl font-bold text-ink">Ready to find your signature scent?</p>
            <Link to="/shop" className="btn-gold px-7 py-3.5 text-xs font-bold uppercase tracking-widest">Shop Fragrances</Link>
          </div>
        </div>
      </div>
    </article>
  );
};
