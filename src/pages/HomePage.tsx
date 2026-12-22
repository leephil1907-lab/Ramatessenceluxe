import React, { useMemo } from 'react';
import { ArrowRight, Building2, Heart, MessageCircle, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link, waLink } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';
import { CinematicHero } from '../components/CinematicHero';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Skeletons';
import { WhatsAppGallery } from '../components/WhatsAppGallery';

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
  usePageMeta(`${config.brand.name} — ${config.brand.tagline}`, 'Ramat Essence Luxe perfume oils, retail and wholesale. Order on WhatsApp for delivery in Nigeria.');

  const whatsappDigits = config.contact.whatsappDigits || config.contact.whatsapp || '2349066197997';

  // Prioritize perfume oils (the heart of the business) and top clean studio bottles.
  const featured = useMemo(() => {
    const oilFirst = products
      .filter((p) => p.category === 'Perfume Oils')
      .sort((a, b) => Number(b.bestseller || b.featured) - Number(a.bestseller || a.featured));
    const rest = products
      .filter((p) => p.category !== 'Perfume Oils')
      .sort((a, b) => Number(b.bestseller) - Number(a.bestseller) || Number(b.featured) - Number(a.featured));
    return [...oilFirst, ...rest].slice(0, 8);
  }, [products]);

  const steps = [
    {
      art: <OilDropperArt />,
      step: 'Step 01',
      title: 'Choose Your Scent',
      body: 'Pick a concentrated perfume oil, roll-on or gift set you love — or browse by scent family.',
      linkTo: '/shop',
      linkLabel: 'Browse collection',
    },
    {
      art: <ChatOrderArt />,
      step: 'Step 02',
      title: 'Order Online or on WhatsApp',
      body: 'Add to bag for guest checkout, or message us on WhatsApp for scent advice, retail bundles or wholesale.',
      href: waLink(whatsappDigits, 'Hello Ramat Essence Luxe! I would like to order perfume oils.'),
      linkLabel: 'Chat on WhatsApp',
    },
    {
      art: <DeliveryBoxArt />,
      step: 'Step 03',
      title: 'Delivery in Nigeria',
      body: 'Once payment is confirmed, we pack your order carefully and confirm delivery to your location in Nigeria.',
      linkTo: '/delivery-returns',
      linkLabel: 'Delivery & returns',
    },
  ];

  return (
    <div className="bg-white">
      <CinematicHero />

      {/* Bestsellers — perfume oils front and centre */}
      <section className="bg-white py-10 sm:py-14">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
            className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-gold">Perfume Oils · Signature Picks</p>
              <h2 className="mt-2 font-editorial text-3xl font-bold text-ink sm:text-[42px]">House Bestsellers</h2>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-stone-600 sm:text-sm">
                Rich perfume oils and signature scents, in clear sizes and honest Naira prices.
              </p>
            </div>
            <Link
              to="/shop"
              className="inline-flex w-fit items-center gap-2 rounded-full border border-[#e2d7c1] bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-ink transition hover:border-gold hover:bg-[#faf7f1]"
            >
              Shop All Scents <ArrowRight size={14} />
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

      {/* Two clear pathways: Retail perfume oils vs Wholesale & resellers (compact thumbnails, not giant images) */}
      <section className="border-y border-[#eee6d6] bg-[#faf7f1] py-10 sm:py-14">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-gold">Retail &amp; Wholesale</p>
            <h2 className="mt-2 font-editorial text-3xl font-bold text-ink sm:text-[40px]">For Yourself — Or for Your Business</h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
              Ramat Essence Luxe perfume oils, retail and wholesale. Choose what you need below.
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:mt-8 sm:grid-cols-2 sm:gap-6">
            <Link
              to="/shop?category=Perfume%20Oils"
              className="group flex items-center justify-between gap-4 overflow-hidden rounded-2xl border border-[#e8dfcd] bg-white p-4 transition duration-300 hover:-translate-y-0.5 hover:border-gold hover:shadow-[0_18px_38px_-24px_rgba(45,34,16,0.28)] sm:p-6"
            >
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f1e6] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gold">
                  <Heart size={11} /> Retail · For You
                </span>
                <h3 className="mt-2.5 font-editorial text-xl font-bold leading-tight text-ink sm:text-3xl">Perfume Oils by the Bottle</h3>
                <p className="mt-1.5 hidden text-xs leading-relaxed text-stone-600 sm:block">
                  Concentrated roll-ons, dropper oils and signature blends in single sizes — for daily wear or thoughtful gifting.
                </p>
                <p className="mt-1.5 text-xs text-stone-600 sm:hidden">Roll-ons &amp; dropper oils, single sizes.</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gold sm:text-xs">
                  Shop Retail Oils <ArrowRight size={13} className="transition group-hover:translate-x-1" />
                </span>
              </div>
              <img
                src="/assets/products/signature-yellow-cap-roll-on-oil-12ml.webp"
                alt="Signature 12ml roll-on perfume oil — Ramat Essence Luxe"
                loading="lazy"
                className="h-24 w-24 shrink-0 rounded-xl border border-[#eee5d2] object-cover sm:h-32 sm:w-32"
              />
            </Link>

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#e8dfcd] bg-white p-4 transition duration-300 hover:border-gold hover:shadow-[0_18px_38px_-24px_rgba(45,34,16,0.28)] sm:p-6">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f1e6] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gold">
                  <Building2 size={11} /> Wholesale · Resellers
                </span>
                <h3 className="mt-2.5 font-editorial text-xl font-bold leading-tight text-ink sm:text-3xl">Stock Our Oils &amp; Resell</h3>
                <p className="mt-1.5 hidden text-xs leading-relaxed text-stone-600 sm:block">
                  Order perfume oils in larger quantities for your shop, customers or special occasions at wholesale rates.
                </p>
                <p className="mt-1.5 text-xs text-stone-600 sm:hidden">Bulk quantities at reseller rates.</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <a
                    href={waLink(whatsappDigits, 'Hello Ramat Essence Luxe! Please share your wholesale perfume oils prices and quantities.')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gold hover:text-ink sm:text-xs"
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

      {/* Illustrated 3-step ordering flow */}
      <section className="bg-white py-11 sm:py-16">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <div className="text-center">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.24em] text-gold">
              <Sparkles size={12} /> Simple &amp; Personal
            </p>
            <h2 className="mt-2 font-editorial text-3xl font-bold text-ink sm:text-[40px]">How to Get Your Scent</h2>
            <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-stone-600 sm:text-sm">
              Order on WhatsApp for delivery in Nigeria — or check out right here online. Three easy steps.
            </p>
          </div>

          <div className="relative mt-8 grid gap-4 sm:mt-10 md:grid-cols-3 md:gap-6">
            {/* Subtle connecting line on desktop */}
            <div className="pointer-events-none absolute left-[18%] right-[18%] top-12 hidden border-t border-dashed border-[#d8c69f] md:block" aria-hidden="true" />
            {steps.map((s, i) => (
              <motion.div
                key={s.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                className="relative rounded-2xl border border-[#ebe2d0] bg-[#fcfaf5] p-5 text-center sm:p-6"
              >
                <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-[#e9dec6] bg-white shadow-sm">
                  {s.art}
                </div>
                <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.24em] text-gold">{s.step}</p>
                <h3 className="mt-1.5 font-editorial text-2xl font-bold text-ink">{s.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-600">{s.body}</p>
                {s.href ? (
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="mt-3.5 inline-flex items-center gap-1 text-xs font-bold text-gold hover:text-ink">
                    {s.linkLabel} <ArrowRight size={12} />
                  </a>
                ) : (
                  <Link to={s.linkTo!} className="mt-3.5 inline-flex items-center gap-1 text-xs font-bold text-gold hover:text-ink">
                    {s.linkLabel} <ArrowRight size={12} />
                  </Link>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Real WhatsApp customer feedback preview — uncropped screenshots */}
      <section className="border-t border-[#eee6d6] bg-[#faf7f1] py-11 sm:py-14" aria-label="Real customer feedback on WhatsApp">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-10">
          <WhatsAppGallery limit={4} layout="preview" showFooterCta={false} />
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 text-center">
            <Link to="/reviews" className="btn-obsidian inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-bold uppercase tracking-widest">
              Read All Customer Feedback <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
