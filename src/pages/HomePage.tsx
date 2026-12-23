import React, { useMemo } from 'react';
import { ArrowRight, Building2, Cloud, Flame, Heart, MessageCircle, Sparkles, Truck } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link, waLink } from '../lib/router';
import { formatNgn } from '../lib/api';
import { usePageMeta, useStore } from '../lib/store';
import { CinematicHero } from '../components/CinematicHero';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Skeletons';
import { WhatsAppGallery } from '../components/WhatsAppGallery';

const MOOD_STYLES = {
  sweet: { icon: <Heart size={20} className="text-[#9d5a3a]" />, circle: 'bg-[#fbefdf]' },
  bold: { icon: <Flame size={20} className="text-gold" />, circle: 'bg-[#f5ebf0]' },
  soft: { icon: <Cloud size={20} className="text-stone-600" />, circle: 'bg-[#f3f1ec]' },
} as const;

const SCENT_FINDER_CARDS = [
  {
    key: 'sweet' as const,
    label: 'Sweet',
    to: '/shop?mood=Sweet',
    body: 'Juicy fruits, sweet sugar and honeyed amber — think Sugar Baby, Strawberry or Pineapple 20ml oils.',
    tags: ['Sugar Baby', 'Strawberry', 'Honeyed Amber'],
  },
  {
    key: 'bold' as const,
    label: 'Bold',
    to: '/shop?mood=Bold',
    body: 'Deep smoky oud, incense woods and warm pepper — scents that make an entrance.',
    tags: ['Oud Inferno', 'Club de Nuit', 'Smoky Woods'],
  },
  {
    key: 'soft' as const,
    label: 'Soft',
    to: '/shop?mood=Soft',
    body: 'Gentle vanilla musk, soft florals and warm amber — easy, close-to-skin everyday luxury.',
    tags: ['Vanilla Musk', 'Soft Florals', 'Warm Amber'],
  },
];

const OilDropperArt: React.FC = () => (
  <svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect x="19" y="2" width="10" height="5.5" rx="2.5" stroke="#8d6c28" strokeWidth="1.5" fill="#f8f3e7" />
    <rect x="17" y="8" width="14" height="5" rx="1.2" stroke="#8d6c28" strokeWidth="1.5" fill="#fff" />
    <path d="M14 18 C14 15 17 14 24 14 C31 14 34 15 34 18 V39 C34 41.5 32 43 29.5 43 H18.5 C16 43 14 41.5 14 39 Z" stroke="#8d6c28" strokeWidth="1.5" fill="#fff" />
    <rect x="18" y="23" width="12" height="13" rx="1.5" stroke="#8d6c28" strokeWidth="1.2" fill="#f7f1e3" />
    <path d="M24 26.5 C24 26.5 21.5 30 21.5 31.6 A2.5 2.5 0 0 0 26.5 31.6 C26.5 30 24 26.5 24 26.5Z" fill="#c2a05a" />
    <path d="M41.5 24 C41.5 24 38.5 28 38.5 30 A3 3 0 0 0 44.5 30 C44.5 28 41.5 24 41.5 24Z" stroke="#8d6c28" strokeWidth="1.3" fill="#f5ebd4" />
  </svg>
);

const ChatOrderArt: React.FC = () => (
  <svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path d="M12 8 H36 A5 5 0 0 1 41 13 V30 A5 5 0 0 1 36 35 H21 L12 42 V35 H12 A5 5 0 0 1 7 30 V13 A5 5 0 0 1 12 8 Z" stroke="#8d6c28" strokeWidth="1.5" fill="#fff" />
    <path d="M24 28.5 C17.5 24.2 16 20.2 19 18 C21 16.4 23.2 17.6 24 19.2 C24.8 17.6 27 16.4 29 18 C32 20.2 30.5 24.2 24 28.5 Z" stroke="#1d8a54" strokeWidth="1.5" fill="#eaf6ef" />
  </svg>
);

const DeliveryBoxArt: React.FC = () => (
  <svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect x="8" y="12" width="32" height="22" rx="2.5" stroke="#8d6c28" strokeWidth="1.5" fill="#fff" />
    <path d="M8 20 H40" stroke="#8d6c28" strokeWidth="1.3" />
    <path d="M18 12 V20 H30 V12" stroke="#8d6c28" strokeWidth="1.3" fill="#f7f1e3" />
    <path d="M24 25 L26.2 29.4 L31 30.1 L27.5 33.5 L28.3 38.2 L24 35.9 L19.7 38.2 L20.5 33.5 L17 30.1 L21.8 29.4 Z" fill="#c2a05a" transform="translate(0,-2)" />
    <path d="M15 40 H33" stroke="#8d6c28" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M20 44 H28" stroke="#8d6c28" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const HomePage: React.FC = () => {
  const { products, productsLoading, productsError, refreshProducts, config } = useStore();
  usePageMeta(
    `${config.brand.name} — Smell Like Luxury. Feel Like Royalty.`,
    'Rich, long-wearing perfume oils, sprays and gift sets from Ramat Essence Luxe. Shop best sellers or order on WhatsApp.'
  );

  const whatsappDigits = config.contact.whatsappDigits || config.contact.whatsapp || '2349066197997';
  const deliveryZones = Array.isArray(config.delivery?.zones) ? config.delivery.zones : [];
  const freeThreshold = config.delivery?.freeShippingThresholdNgn || 0;

  // 4 best sellers — perfume oils front and centre, live names, 30ml size and real DB prices.
  const bestSellers = useMemo(() => {
    const preferredOilSlugs = [
      'velvet-dominion-pure-perfume-oil-50ml',
      'artisan-20ml-oil-dropper-collection',
      'oud-inferno-concentrated-oil-20ml',
      'signature-yellow-cap-pure-perfume-oil-12ml',
    ];
    const picks: typeof products = [];
    for (const slug of preferredOilSlugs) {
      const found = products.find((p) => p.slug === slug && p.active !== false);
      if (found && !picks.some((x) => x.id === found.id)) picks.push(found);
    }
    const restOils = products.filter((p) => p.category === 'Perfume Oils' && p.active !== false && !picks.some((x) => x.id === p.id));
    for (const p of restOils) if (picks.length < 4) picks.push(p);
    const otherBest = products.filter((p) => (p.bestseller || p.featured) && !picks.some((x) => x.id === p.id));
    for (const p of otherBest) if (picks.length < 4) picks.push(p);
    return picks.slice(0, 4);
  }, [products]);

  const starterPackWaUrl = waLink(
    whatsappDigits,
    'Hello Ramat Essence Luxe! I would like to order the ₦15,000 Wholesaler Starter Pack (60ml of perfume oil in 20 bottles of 3ml). Please confirm the available scents and how to order.'
  );

  const steps = [
    {
      art: <OilDropperArt />,
      step: 'Step 01',
      title: 'Choose Your Scent',
      body: 'Pick a concentrated perfume oil, roll-on or spray you love — or use our Sweet, Bold or Soft scent finder.',
      linkTo: '/shop',
      linkLabel: 'Browse collection',
    },
    {
      art: <ChatOrderArt />,
      step: 'Step 02',
      title: 'Order Online or on WhatsApp',
      body: 'Add to cart for guest checkout, or message us on WhatsApp for scent advice, retail bundles or wholesale.',
      href: waLink(whatsappDigits, 'Hello Ramat Essence Luxe! I would like to order perfume oils.'),
      linkLabel: 'Chat on WhatsApp',
    },
    {
      art: <DeliveryBoxArt />,
      step: 'Step 03',
      title: 'Fast, Clear Delivery',
      body: 'See delivery fees and usual delivery days for your zone before checkout. Once payment is confirmed, we pack and ship your order.',
      linkTo: '/delivery-returns',
      linkLabel: 'Delivery & returns',
    },
  ];

  return (
    <div className="bg-white">
      <CinematicHero />

      {/* 1. Four best sellers with real prices + Add to cart right under the hero */}
      <section id="best-sellers" className="scroll-mt-28 border-y border-[#efe7d6] bg-[#faf7f1] py-9 sm:py-12">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35 }}
            className="mb-6 flex flex-wrap items-end justify-between gap-3"
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-gold">Most Loved Oils</p>
              <h2 className="mt-1.5 font-editorial text-3xl font-bold text-ink sm:text-4xl">Best Sellers</h2>
              <p className="mt-1.5 text-xs text-stone-600 sm:text-sm">Real Naira prices, clear bottle sizes and quick Add to cart.</p>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dfd2b6] bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:border-gold hover:bg-[#fffaf0]"
            >
              Shop All <ArrowRight size={14} />
            </Link>
          </motion.div>

          {productsLoading ? (
            <ProductGridSkeleton count={4} cols="grid-cols-2 lg:grid-cols-4" />
          ) : productsError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <p className="font-semibold text-red-900">{productsError}</p>
              <button type="button" onClick={() => refreshProducts()} className="btn-obsidian mt-4 rounded-full px-6 py-3 text-xs font-bold uppercase tracking-wider">
                Retry Loading Collection
              </button>
            </div>
          ) : bestSellers.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {bestSellers.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          ) : (
            <div className="rounded-2xl border border-sand bg-white p-10 text-center text-sm text-stone-600">
              Our fragrance collection is currently being updated. Please check back shortly.
            </div>
          )}
        </div>
      </section>

      {/* 2. Scent Finder — Sweet, Bold or Soft */}
      <section id="scent-finder" className="bg-white py-11 sm:py-16">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.24em] text-gold">
              <Sparkles size={12} /> Scent Finder
            </p>
            <h2 className="mt-2 font-editorial text-3xl font-bold text-ink sm:text-[42px]">Sweet, Bold or Soft?</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">Choose a mood to see the matching perfume oils from our collection.</p>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-3 sm:gap-6">
            {SCENT_FINDER_CARDS.map((m, idx) => {
              const style = MOOD_STYLES[m.key];
              return (
                <motion.div
                  key={m.key}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: idx * 0.05 }}
                >
                  <Link
                    to={m.to}
                    className="group flex h-full flex-col justify-between rounded-2xl border border-[#e8dfcc] bg-[#fcfaf6] p-5 transition duration-300 hover:-translate-y-1 hover:border-gold hover:shadow-[0_18px_36px_-24px_rgba(45,34,16,0.28)] sm:p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className={`flex h-11 w-11 items-center justify-center rounded-full ${style.circle}`}>{style.icon}</span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e3d7bf] bg-white text-gold transition group-hover:border-gold group-hover:bg-gold group-hover:text-white">
                          <ArrowRight size={15} />
                        </span>
                      </div>
                      <h3 className="mt-4 font-editorial text-3xl font-bold text-ink sm:text-[34px]">{m.label}</h3>
                      <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">{m.body}</p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {m.tags.map((t) => (
                        <span key={t} className="rounded-full border border-[#ece2cf] bg-white px-2.5 py-1 text-[10px] font-semibold text-stone-700">{t}</span>
                      ))}
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Genuine customer reviews — real WhatsApp screenshots owned by the store, no made-up quotes */}
      <section className="border-y border-[#eee6d6] bg-[#faf7f1] py-11 sm:py-14" aria-label="Real customer feedback on WhatsApp">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <WhatsAppGallery layout="preview" showFooterCta={false} limit={config.reviewsGallery?.length || 7} />
        </div>
      </section>

      {/* 4. ₦15,000 Wholesaler Starter Pack for resellers */}
      <section className="bg-white py-12 sm:py-16" aria-label="Wholesaler Starter Pack">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <div className="overflow-hidden rounded-3xl border-2 border-[#d8bf82] bg-gradient-to-br from-[#fffdf8] via-[#fbf6ea] to-[#f4ebd6] shadow-[0_24px_50px_-34px_rgba(80,56,15,0.35)]">
            <div className="grid items-center gap-7 p-6 sm:p-10 lg:grid-cols-12 lg:gap-10">
              <div className="min-w-0 lg:col-span-7">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#dfc993] bg-white px-3.5 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.2em] text-gold">
                  <Building2 size={12} /> For Resellers · Starter Offer
                </span>
                <h2 className="mt-4 font-editorial text-[32px] font-bold leading-tight text-ink sm:text-[46px]">
                  Wholesaler Starter Pack
                </h2>
                <div className="mt-2 flex flex-wrap items-baseline gap-3">
                  <p className="text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">₦15,000</p>
                  <span className="text-xs font-semibold text-stone-600 sm:text-sm">Start selling perfume oils without a huge upfront budget.</span>
                </div>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone-700 sm:text-base">
                  Our ₦15,000 starter pack is designed for resellers who want to test our perfume oils with customers and learn what sells fastest in their area.
                </p>
                <ul className="mt-5 space-y-2.5 text-xs leading-relaxed text-stone-700 sm:text-sm">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                    <span><strong>60ml of perfume oil in 20 bottles of 3ml</strong> — ready to resell piece by piece, or gifts.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                    <span>Starter-friendly ₦15,000 budget with room to move up to larger wholesale orders as you grow.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                    <span>Message us on WhatsApp and we will confirm the available scents before you pay — no guesswork.</span>
                  </li>
                </ul>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href={starterPackWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-obsidian inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-xs font-bold sm:px-8 sm:text-sm"
                  >
                    <MessageCircle size={16} /> Order ₦15,000 Starter Pack on WhatsApp
                  </a>
                  <Link to="/discovery#wholesale" className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 underline underline-offset-4 hover:text-gold sm:text-sm">
                    Wholesale guide <ArrowRight size={14} />
                  </Link>
                </div>
              </div>

              <div className="min-w-0 lg:col-span-5">
                <div className="rounded-2xl border border-[#e6dac0] bg-white p-4 sm:p-5">
                  <p className="text-center text-[11px] font-bold uppercase tracking-[0.2em] text-gold">From Our Perfume Oil Range</p>
                  <div className="mt-3 grid grid-cols-3 gap-2.5">
                    {[
                      { src: '/assets/products/velvet-dominion-pure-perfume-oil-30ml.webp', alt: 'Velvet Dominion 30ml perfume oil bottle' },
                      { src: '/assets/products/signature-yellow-cap-roll-on-oil-12ml.webp', alt: '12ml roll-on perfume oil bottle' },
                      { src: '/assets/products/oud-inferno-concentrated-oil-20ml.webp', alt: 'Oud Inferno 20ml perfume oil bottle' },
                    ].map((img) => (
                      <div key={img.src} className="overflow-hidden rounded-xl border border-[#efe6d4] bg-[#f7f3ea]">
                        <img src={img.src} alt={img.alt} loading="lazy" className="aspect-square h-auto w-full object-cover" />
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-center text-[11px] leading-relaxed text-stone-500">
                    Pack contents: 60ml of perfume oil in 20 × 3ml bottles. Bottle photos from our oil collection shown for reference.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Delivery fees and usual delivery times shown before checkout */}
      <section className="border-y border-[#eee6d6] bg-[#faf7f1] py-11 sm:py-14">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.24em] text-gold">
                <Truck size={13} /> Know Before You Checkout
              </p>
              <h2 className="mt-2 font-editorial text-3xl font-bold text-ink sm:text-[38px]">Delivery Fees &amp; Usual Times</h2>
              <p className="mt-1.5 max-w-xl text-xs text-stone-600 sm:text-sm">
                Clear zone fees and usual delivery timeframes up front — also shown in your shopping bag.
              </p>
            </div>
            {freeThreshold > 0 && (
              <p className="w-fit rounded-full bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
                Free delivery on orders from {formatNgn(freeThreshold)}
              </p>
            )}
          </div>

          {deliveryZones.length > 0 && (
            <div className="mt-7 grid gap-4 sm:grid-cols-3">
              {deliveryZones.map((z) => (
                <div key={z.id} className="rounded-2xl border border-[#e7dcc5] bg-white p-5 shadow-[0_10px_26px_-24px_rgba(45,34,16,0.25)] sm:p-6">
                  <p className="font-editorial text-xl font-bold text-ink sm:text-2xl">{z.name}</p>
                  <p className="mt-3 text-2xl font-extrabold text-ink sm:text-3xl">{formatNgn(z.feeNgn)}</p>
                  {z.eta ? <p className="mt-2 text-xs font-semibold text-gold">Usually arrives in {z.eta}</p> : null}
                </div>
              ))}
            </div>
          )}

          <p className="mt-5 text-xs text-stone-600">
            Usual delivery times start after payment confirmation and exclude public holidays. <Link to="/delivery-returns" className="font-semibold text-gold underline underline-offset-2">Read delivery &amp; returns details →</Link>
          </p>
        </div>
      </section>

      {/* 6. Retail vs wholesale pathways */}
      <section className="bg-white py-11 sm:py-14">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-gold">Retail &amp; Wholesale</p>
            <h2 className="mt-2 font-editorial text-3xl font-bold text-ink sm:text-[40px]">Shop One Bottle — Or Stock Up to Resell</h2>
          </div>

          <div className="mt-6 grid gap-4 sm:mt-8 sm:grid-cols-2 sm:gap-6">
            <Link
              to="/shop?category=Perfume%20Oils"
              className="group flex items-center justify-between gap-4 overflow-hidden rounded-2xl border border-[#e8dfcd] bg-[#fcfaf5] p-4 transition duration-300 hover:-translate-y-0.5 hover:border-gold sm:p-6"
            >
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3ead7] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gold">
                  <Heart size={11} /> Retail · For You
                </span>
                <h3 className="mt-2.5 font-editorial text-xl font-bold leading-tight text-ink sm:text-3xl">Perfume Oils by the Bottle</h3>
                <p className="mt-1.5 hidden text-xs leading-relaxed text-stone-600 sm:block">
                  Concentrated roll-ons, dropper oils and signature blends — for daily wear or thoughtful gifting.
                </p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-gold sm:text-xs">
                  Shop Retail Oils <ArrowRight size={13} />
                </span>
              </div>
              <img
                src="/assets/products/signature-yellow-cap-roll-on-oil-12ml.webp"
                alt="Signature 12ml roll-on perfume oil — Ramat Essence Luxe"
                loading="lazy"
                className="h-24 w-24 shrink-0 rounded-xl border border-[#eee5d2] object-cover sm:h-32 sm:w-32"
              />
            </Link>

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#e8dfcd] bg-[#fcfaf5] p-4 sm:p-6">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3ead7] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gold">
                  <Building2 size={11} /> Wholesale · Resellers
                </span>
                <h3 className="mt-2.5 font-editorial text-xl font-bold leading-tight text-ink sm:text-3xl">Stock Our Oils &amp; Resell</h3>
                <p className="mt-1.5 hidden text-xs leading-relaxed text-stone-600 sm:block">
                  Order perfume oils in larger quantities for your shop, customers or special occasions at wholesale rates.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <a
                    href={waLink(whatsappDigits, 'Hello Ramat Essence Luxe! Please share your wholesale perfume oils prices and quantities.')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-gold hover:text-ink sm:text-xs"
                  >
                    <MessageCircle size={13} /> Get Wholesale Prices
                  </a>
                  <Link to="/discovery#wholesale" className="text-[11px] font-semibold text-stone-600 underline underline-offset-2 hover:text-gold sm:text-xs">
                    Wholesale form
                  </Link>
                </div>
              </div>
              <img
                src="/assets/products/artisan-20ml-oil-dropper-collection.webp"
                alt="20ml perfume oil dropper bottles — Ramat Essence Luxe"
                loading="lazy"
                className="h-24 w-24 shrink-0 rounded-xl border border-[#eee5d2] object-cover sm:h-32 sm:w-32"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 7. Simple ordering steps */}
      <section className="border-t border-[#eee6d6] bg-[#faf7f1] py-11 sm:py-16">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <div className="text-center">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.24em] text-gold">
              <Sparkles size={12} /> Simple &amp; Personal
            </p>
            <h2 className="mt-2 font-editorial text-3xl font-bold text-ink sm:text-[40px]">How to Get Your Scent</h2>
          </div>

          <div className="relative mt-8 grid gap-4 sm:mt-10 md:grid-cols-3 md:gap-6">
            <div className="pointer-events-none absolute left-[18%] right-[18%] top-12 hidden border-t border-dashed border-[#d8c69f] md:block" aria-hidden="true" />
            {steps.map((s, i) => (
              <motion.div
                key={s.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.35, delay: i * 0.06 }}
                className="relative rounded-2xl border border-[#ebe2d0] bg-white p-5 text-center sm:p-6"
              >
                <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-[#e9dec6] bg-[#fcf9f2] shadow-sm">
                  {s.art}
                </div>
                <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.24em] text-gold">{s.step}</p>
                <h3 className="mt-1.5 font-editorial text-2xl font-bold text-ink">{s.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-600">{s.body}</p>
                {s.href ? (
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="mt-3.5 inline-flex items-center gap-1 text-xs font-semibold text-gold hover:text-ink">
                    {s.linkLabel} <ArrowRight size={12} />
                  </a>
                ) : (
                  <Link to={s.linkTo!} className="mt-3.5 inline-flex items-center gap-1 text-xs font-semibold text-gold hover:text-ink">
                    {s.linkLabel} <ArrowRight size={12} />
                  </Link>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
