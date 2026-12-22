import React, { useMemo } from 'react';
import { ArrowRight, Gift, Sparkles, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';
import { CinematicHero } from '../components/CinematicHero';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Skeletons';
import { WhatsAppGallery } from '../components/WhatsAppGallery';
import { CacBadge } from '../components/CacBadge';

const STUDIO_SINGLE_IMAGES = [
  'mixed-fragrance-quilted-crystal.webp',
  'velvet-dominion-pure-perfume-oil-50ml.webp',
  'yum-boujee-marshmallow-81-50ml.webp',
  'oud-inferno-concentrated-oil-20ml.webp',
  'eden-royale-eau-de-parfum-50ml.webp',
  'royal-signature-extrait.webp',
  'oud-red-signature-30ml.webp',
  'coco-noir-signature-30ml.webp',
  'bouje-mist-sweetness-30ml.webp',
  'signature-yellow-cap-roll-on-oil-12ml.webp',
];

export const HomePage: React.FC = () => {
  const { products, productsLoading, productsError, refreshProducts, config } = useStore();
  usePageMeta(`${config.brand.name} — ${config.brand.tagline}`, config.brand.heroSubtitle);

  const featured = useMemo(() => {
    // Put the crisp studio single-bottle shots right up front so Home opens on single perfumes.
    const studioRank = (p: { imageUrl: string }) => {
      const idx = STUDIO_SINGLE_IMAGES.findIndex((f) => (p.imageUrl || '').endsWith(f));
      return idx === -1 ? 999 : idx;
    };
    const studio = products.filter((p) => studioRank(p) < 999).sort((a, b) => studioRank(a) - studioRank(b));
    const others = products
      .filter((p) => studioRank(p) === 999 && (p.bestseller || p.featured) && p.category !== 'Wholesale & Gift')
      .sort((a, b) => Number(b.bestseller) - Number(a.bestseller));
    return [...studio, ...others].slice(0, 8);
  }, [products]);

  const discoveryCount = products.filter((p) => p.category === 'Discovery Sets').length;

  return (
    <div className="bg-white">
      <CinematicHero />

      {/* House Bestsellers — single bottles front and centre */}
      <section className="bg-gradient-to-b from-white via-[#fffdf7] to-[#fffaf0] py-12 sm:py-16">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-gold">Single Bottles · Signature Scents</p>
              <h2 className="mt-2 font-editorial text-4xl font-bold text-ink sm:text-[46px]">House Bestsellers</h2>
              <p className="mt-2 text-sm text-stone-600">Our most-loved single perfumes and oils — clear sizes, honest Naira prices, delivered nationwide.</p>
            </div>
            <Link
              to="/shop"
              className="inline-flex w-fit items-center gap-2 rounded-full border border-[#e8d199] bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-ink transition hover:border-gold hover:bg-[#fff6d6]"
            >
              Shop All Scents <ArrowRight size={14} />
            </Link>
          </motion.div>

          {productsLoading ? (
            <ProductGridSkeleton count={4} cols="grid-cols-2 lg:grid-cols-4" />
          ) : productsError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <p className="font-semibold text-red-900">{productsError}</p>
              <button type="button" onClick={() => refreshProducts()} className="btn-gold mt-4 rounded-full px-6 py-3 text-xs font-bold uppercase tracking-wider">
                Retry Loading Collection
              </button>
            </div>
          ) : featured.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {featured.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          ) : (
            <div className="rounded-2xl border border-sand bg-cream p-10 text-center text-sm text-stone-600">
              Our fragrance collection is currently being updated. Please check back shortly.
            </div>
          )}
        </div>
      </section>

      {/* Bright CAC-verified trust band */}
      <section className="border-y border-[#f0e0b5] bg-white py-8 sm:py-10">
        <div className="mx-auto flex max-w-[1180px] flex-col items-center justify-between gap-6 px-5 text-center md:flex-row md:text-left">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:text-left">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#fff5d6] ring-4 ring-[#fff9e8]">
              <ShieldCheck size={30} className="text-gold" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-gold">Shop With Confidence</p>
              <h3 className="mt-1 font-editorial text-2xl font-bold text-ink sm:text-3xl">
                A CAC-Registered Fragrance House You Can Trust
              </h3>
              <p className="mt-1 max-w-xl text-sm text-stone-600">
                Registered with Nigeria’s Corporate Affairs Commission under{' '}
                <strong className="text-ink">{config.brand.cacBusinessName || 'RAMAT_ESSENCE-LUXE'}</strong> —{' '}
                Business Name Reg. No. <strong className="text-ink">BN {config.brand.cacRegNumber || '8147467'}</strong>. Click to view the details and verify.
              </p>
            </div>
          </div>
          <CacBadge tone="white" />
        </div>
      </section>

      {/* Real WhatsApp customer feedback preview — screenshots never cropped */}
      <section className="border-b border-sand bg-cream py-12 sm:py-16" aria-label="Real customer feedback on WhatsApp">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
          <WhatsAppGallery limit={4} layout="preview" showFooterCta={false} />
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-center">
            <Link to="/reviews" className="btn-gold inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-bold uppercase tracking-widest">
              Explore All Customer Feedback <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* Bright ivory & gold two-panel closing band */}
      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto grid max-w-[1360px] gap-6 px-4 sm:px-8 md:grid-cols-2 lg:px-10">
          <Link
            to="/discovery"
            className="group relative flex min-h-[250px] items-center overflow-hidden rounded-3xl border border-[#ecd698] bg-gradient-to-br from-[#fff4c4] via-[#fffbf0] to-white p-7 text-ink transition hover:-translate-y-1 hover:shadow-[0_24px_50px_-24px_rgba(185,138,47,0.4)] sm:p-9"
          >
            <div className="relative z-10 max-w-[62%]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-gold shadow-sm">
                <Gift size={12} /> {discoveryCount > 0 ? `${discoveryCount} ${discoveryCount === 1 ? 'Curated Set' : 'Curated Sets'}` : 'Discovery & Gifting'}
              </div>
              <h3 className="mt-3 font-editorial text-2xl font-bold leading-tight text-ink sm:text-4xl">Find Your Signature, Gift With Grace</h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
                Explore our scent mood guide to find notes you love, or treat someone special to the Signature Pink Discovery Gift Box.
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold">
                Explore Discovery <ArrowRight size={14} className="transition group-hover:translate-x-1" />
              </span>
            </div>
            <img
              src="/assets/products/yum-boujee-marshmallow-81-50ml.webp"
              alt="Yum Boujee Marshmallow pink perfume bottle on white marble — Ramat Essence Luxe"
              className="absolute -right-3 top-1/2 h-[115%] w-[40%] -translate-y-1/2 rounded-l-2xl object-cover object-left-top shadow-xl transition duration-700 group-hover:scale-105 sm:right-4 sm:h-[88%] sm:w-[34%] sm:rounded-2xl"
            />
          </Link>

          <Link
            to="/shop?category=Perfume%20Oils"
            className="group relative flex min-h-[250px] items-center overflow-hidden rounded-3xl border border-[#e8d5a5] bg-gradient-to-br from-[#fff9eb] via-white to-[#fff3cf] p-7 text-ink transition hover:-translate-y-1 hover:shadow-[0_24px_50px_-24px_rgba(185,138,47,0.4)] sm:p-9"
          >
            <div className="relative z-10 max-w-[62%]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-gold shadow-sm">
                <Sparkles size={12} /> Pure Concentrated Oils
              </div>
              <h3 className="mt-3 font-editorial text-2xl font-bold leading-tight text-ink sm:text-4xl">Pure Perfume Oils for Tropical Days</h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
                Skin-close, long-wearing concentrated oils that bloom beautifully in warm weather — a drop goes a long way.
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold">
                Shop Perfume Oils <ArrowRight size={14} className="transition group-hover:translate-x-1" />
              </span>
            </div>
            <img
              src="/assets/products/velvet-dominion-pure-perfume-oil-50ml.webp"
              alt="Velvet Dominion pure perfume oil bottle on white marble"
              className="absolute right-3 top-1/2 h-[88%] w-[33%] -translate-y-1/2 rounded-2xl border border-[#efe2c3] object-cover shadow-xl transition duration-700 group-hover:scale-105"
            />
          </Link>
        </div>
      </section>
    </div>
  );
};
