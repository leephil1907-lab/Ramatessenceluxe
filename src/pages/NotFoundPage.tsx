import React from 'react';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { Link } from '../lib/router';
import { usePageMeta } from '../lib/store';

export const NotFoundPage: React.FC<{ title?: string; message?: string }> = ({
  title = 'This Scent Trail Has Faded',
  message = 'The fragrance or page you were looking for may have been retired, moved, or no longer be available. Explore our current collection to find your next signature.',
}) => {
  usePageMeta('Page Not Found — 404');
  return (
    <section className="bg-gradient-to-br from-[#fff4cf] via-[#fffaf0] to-white text-ink border-b border-[#efdfba] relative overflow-hidden px-5 py-24 text-center sm:py-32">
      <div className="pointer-events-none absolute inset-0 opacity-15" style={{ background: 'radial-gradient(circle at 50% 40%, #f7bf17 0%, transparent 60%)' }} />
      <div className="relative mx-auto max-w-xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold/40 text-amber">
          <Sparkles size={24} />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.35em] text-gold">Error 404</p>
        <h1 className="mt-4 font-editorial text-5xl font-bold leading-tight text-ink sm:text-6xl">{title}</h1>
        <p className="mt-5 text-sm leading-relaxed text-stone-600 sm:text-base">{message}</p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link to="/shop" className="btn-gold px-7 py-4 text-xs font-bold uppercase tracking-widest">Explore Fragrances</Link>
          <Link to="/" className="inline-flex items-center gap-2 rounded-full border border-[#dfc584] bg-white px-6 py-4 text-xs font-bold uppercase tracking-widest text-ink hover:border-gold">
            <ArrowLeft size={14} /> Home
          </Link>
        </div>
      </div>
    </section>
  );
};
