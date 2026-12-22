import React, { useMemo } from 'react';
import { ArrowRight, Gift, Sparkles } from 'lucide-react';
import { Link } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';
import { CinematicHero } from '../components/CinematicHero';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Skeletons';
import { WhatsAppGallery } from '../components/WhatsAppGallery';

export const HomePage: React.FC = () => {
  const { products, productsLoading, productsError, refreshProducts, config } = useStore();
  usePageMeta(`${config.brand.name} — ${config.brand.tagline}`, config.brand.heroSubtitle);

  const featured = useMemo(() => {
    const withFlag = products.filter((p) => p.bestseller || p.featured);
    const rest = products.filter((p) => !withFlag.some((w) => w.id === p.id));
    return [...withFlag, ...rest].slice(0, 4);
  }, [products]);

  const discoveryCount = products.filter((p) => p.category === 'Discovery Sets' || p.scentFamily.toLowerCase().includes('discovery')).length;

  return (
    <div>
      <CinematicHero />

      {/* Compact Bestsellers shelf — short home page, no endless scroll */}
      <section className="mx-auto max-w-[1360px] px-5 py-14 sm:px-8 lg:px-10 lg:py-16">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">Curated For You</p>
            <h2 className="mt-2 font-editorial text-4xl font-bold text-ink sm:text-[44px]">House Bestsellers</h2>
            <p className="mt-1 text-sm text-stone-500">Our most-loved fragrances — live prices, real sizes, nationwide delivery.</p>
          </div>
          <Link to="/shop" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-ink transition hover:text-gold">
            View All Fragrances <ArrowRight size={14} />
          </Link>
        </div>

        {productsLoading ? (
          <ProductGridSkeleton count={4} />
        ) : productsError ? (
          <div className="border border-red-200 bg-red-50 p-8 text-center">
            <p className="font-semibold text-red-900">{productsError}</p>
            <button type="button" onClick={() => refreshProducts()} className="btn-obsidian mt-4 px-6 py-3 text-xs font-bold uppercase tracking-wider">
              Retry Loading Collection
            </button>
          </div>
        ) : featured.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        ) : (
          <div className="border border-sand bg-cream p-10 text-center text-sm text-stone-600">
            Our fragrance collection is currently being updated. Please check back shortly.
          </div>
        )}
      </section>

      {/* Real WhatsApp customer feedback preview — screenshots never cropped */}
      <section className="border-y border-sand bg-cream py-14 sm:py-16" aria-label="Real customer feedback on WhatsApp">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
          <WhatsAppGallery limit={4} layout="preview" showFooterCta={false} />
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-center">
            <Link to="/reviews" className="btn-obsidian inline-flex items-center gap-2 px-6 py-3 text-xs font-bold uppercase tracking-widest">
              Explore All Customer Feedback <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* Compact two-panel closing band */}
      <section className="mx-auto max-w-[1360px] px-5 pb-16 sm:px-8 lg:px-10">
        <div className="grid gap-6 md:grid-cols-2">
          <Link
            to="/discovery"
            className="group relative overflow-hidden bg-obsidian p-8 text-white transition hover:bg-[#211b15] sm:p-10"
          >
            <div className="relative z-10 max-w-sm">
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
                <Gift size={14} /> {discoveryCount > 0 ? `${discoveryCount} Curated Sets` : 'Discovery & Gifting'}
              </div>
              <h3 className="mt-4 font-editorial text-3xl font-bold leading-tight sm:text-4xl">Find Your Signature, Gift With Grace</h3>
              <p className="mt-3 text-sm leading-relaxed text-white/70">
                Explore discovery boxes, travel sprays and bespoke gift sets — or request wholesale pricing for your boutique.
              </p>
              <span className="mt-6 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber">
                Explore Discovery <ArrowRight size={14} className="transition group-hover:translate-x-1" />
              </span>
            </div>
            <img
              src="/assets/aistudio/IMG-20261217-WA0094_c1d89907.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -bottom-12 h-56 w-56 rounded-full object-cover opacity-20 blur-[1px] transition duration-700 group-hover:opacity-30 sm:h-64 sm:w-64"
            />
          </Link>

          <Link
            to="/shop?category=Perfume%20Oils"
            className="group relative overflow-hidden border border-gold-soft/50 bg-cream p-8 text-ink transition hover:border-gold sm:p-10"
          >
            <div className="relative z-10 max-w-sm">
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
                <Sparkles size={14} /> Alcohol-Free Pure Oils
              </div>
              <h3 className="mt-4 font-editorial text-3xl font-bold leading-tight text-ink sm:text-4xl">Pure Perfume Oils for Tropical Days</h3>
              <p className="mt-3 text-sm leading-relaxed text-stone-600">
                Skin-close, long-wearing concentrated oils crafted to bloom slowly in Nigeria’s warm weather — dab a drop and go.
              </p>
              <span className="mt-6 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-ink">
                Shop Perfume Oils <ArrowRight size={14} className="transition group-hover:translate-x-1" />
              </span>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
};
