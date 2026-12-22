import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, MessageCircle, Package, Sparkles, Truck } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { CacSealIcon } from './CacBadge';
import { DEFAULT_HERO_SLIDES } from '../lib/brandDefaults';
import type { HeroSlide } from '../lib/types';

const slideVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir >= 0 ? 42 : -42 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir >= 0 ? -42 : 42 }),
};

export const CinematicHero: React.FC = () => {
  const { config } = useStore();

  const slides: HeroSlide[] = useMemo(() => {
    const raw = Array.isArray(config.brand.heroSlides) ? config.brand.heroSlides : [];
    const clean = raw.filter(
      (s) => s && typeof s.image === 'string' && !/hero-pov-lifestyle|hero-gift-luxury|brand-signature-flyer|hero-bottle|\/wa-review-/i.test(s.image)
    );
    return clean.length ? clean : DEFAULT_HERO_SLIDES;
  }, [config.brand.heroSlides]);

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [index, slides.length]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const timer = setInterval(() => {
      setDirection(1);
      setIndex((prev) => (prev + 1) % slides.length);
    }, 5600);
    return () => clearInterval(timer);
  }, [paused, slides.length]);

  const goTo = (nextIdx: number, dir: number) => {
    setDirection(dir);
    setIndex(((nextIdx % slides.length) + slides.length) % slides.length);
  };

  const safeIndex = index < slides.length ? index : 0;
  const current = slides[safeIndex] || DEFAULT_HERO_SLIDES[0];
  const tagline = config.brand.tagline || 'Smell Like Luxury. Feel Like Royalty.';
  const defaultTagline = 'Smell Like Luxury. Feel Like Royalty.';
  const whatsappDigits = config.contact.whatsappDigits || config.contact.whatsapp;
  const whatsappUrl = waLink(whatsappDigits, 'Hello Ramat Essence Luxe! I would like to order perfume oils.');

  return (
    <section className="relative w-full overflow-hidden bg-white">
      <div className="mx-auto max-w-[1340px] px-4 pb-7 pt-5 sm:px-8 sm:pb-12 sm:pt-10 lg:px-10 lg:pb-14 lg:pt-12">
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-center lg:gap-10">
          {/* Copy side — compact above the fold */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="order-1 min-w-0 lg:col-span-5"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold sm:text-[11px]">
              {config.brand.slogan || 'Evoke the essence of uniqueness'}
            </p>

            <h1 className="mt-2 font-editorial text-[34px] font-bold leading-[1.04] tracking-tight text-ink sm:text-[50px] lg:text-[56px] xl:text-[62px]">
              {tagline === defaultTagline ? (
                <>
                  Smell Like <span className="text-gold">Luxury.</span>
                  <br />
                  Feel Like <span className="italic text-gold">Royalty.</span>
                </>
              ) : (
                tagline
              )}
            </h1>

            <p className="mt-4 hidden max-w-lg text-[14.5px] leading-[1.7] text-stone-600 lg:block">
              {config.brand.heroSubtitle}
            </p>

            <div className="mt-3.5 flex w-full items-start gap-2 rounded-xl border border-[#e8dfcc] bg-[#fbf9f4] px-3 py-2 text-[11.5px] font-semibold leading-relaxed text-ink sm:mt-4 sm:text-[13px] lg:max-w-lg">
              <Sparkles size={14} className="mt-0.5 shrink-0 text-gold" />
              <span>Ramat Essence Luxe perfume oils, retail and wholesale. Order on WhatsApp for delivery in Nigeria.</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-3">
              <Link
                to="/shop?category=Perfume%20Oils"
                className="btn-obsidian inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-3 text-[11px] font-bold uppercase tracking-wide sm:gap-2 sm:px-7 sm:py-3.5 sm:text-xs"
              >
                <span><span className="sm:hidden">Shop Oils</span><span className="hidden sm:inline">Shop Perfume Oils</span></span> <ArrowRight size={14} className="shrink-0" />
              </Link>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#d6cbb4] bg-white px-3 py-3 text-[11px] font-bold uppercase tracking-wide text-ink transition hover:border-gold hover:bg-cream sm:gap-2 sm:px-6 sm:py-3.5 sm:text-xs"
              >
                <MessageCircle size={14} className="shrink-0 text-[#1d8a54]" /> <span><span className="sm:hidden">WhatsApp Order</span><span className="hidden sm:inline">Order on WhatsApp</span></span>
              </a>
            </div>

            <Link to="/shop" className="mt-4 hidden items-center gap-1.5 text-xs font-semibold text-stone-700 transition hover:text-gold lg:inline-flex">
              Explore all fragrances &amp; sets <ArrowRight size={13} />
            </Link>
          </motion.div>

          {/* Real rectangular carousel slide frame — on desktop AND mobile */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="order-2 w-full min-w-0 lg:col-span-7"
          >
            <div
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onFocusCapture={() => setPaused(true)}
              onBlurCapture={() => setPaused(false)}
              aria-label="Ramat Essence Luxe featured carousel"
              aria-roledescription="carousel"
              className="overflow-hidden rounded-2xl border border-[#e5dac5] bg-white shadow-[0_16px_36px_-24px_rgba(45,34,16,0.24)]"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f5f0e6]">
                <AnimatePresence initial={false} custom={direction}>
                  <motion.div
                    key={`${current.image}-${safeIndex}`}
                    custom={direction}
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0"
                  >
                    <img
                      src={current.image}
                      alt={current.caption || `${config.brand.name} featured collection`}
                      style={{ objectPosition: current.position || current.mobilePosition || 'center center' }}
                      className="h-full w-full object-cover"
                    />
                  </motion.div>
                </AnimatePresence>

                {slides.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous hero slide"
                      onClick={() => goTo(safeIndex - 1, -1)}
                      className="absolute left-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6dcc8] bg-white/95 text-ink shadow-sm transition hover:border-gold hover:bg-cream sm:left-4 sm:h-10 sm:w-10"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Next hero slide"
                      onClick={() => goTo(safeIndex + 1, 1)}
                      className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6dcc8] bg-white/95 text-ink shadow-sm transition hover:border-gold hover:bg-cream sm:right-4 sm:h-10 sm:w-10"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#efe8d9] bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5">
                <p className="min-w-0 flex-1 truncate font-editorial text-[15px] font-semibold text-ink sm:text-lg">
                  {current.caption || config.brand.name}
                </p>
                {slides.length > 1 ? (
                  <div className="flex shrink-0 items-center gap-1.5" role="tablist" aria-label="Hero slides">
                    {slides.map((s, i) => (
                      <button
                        key={`${s.image}-${i}`}
                        type="button"
                        role="tab"
                        aria-selected={i === safeIndex}
                        aria-label={`Go to slide ${i + 1}`}
                        onClick={() => goTo(i, i > safeIndex ? 1 : -1)}
                        className={`h-2 rounded-full transition-all duration-300 ${i === safeIndex ? 'w-5 bg-gold' : 'w-2 bg-[#ded3bd] hover:bg-gold-soft'}`}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </motion.div>

          {/* Mobile-only subtitle below the carousel so phones see the slide frame immediately */}
          <div className="order-3 min-w-0 lg:hidden">
            <p className="text-xs leading-[1.65] text-stone-600">{config.brand.heroSubtitle}</p>
            <Link to="/shop" className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-gold">
              Explore all fragrances &amp; sets <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* Calm business trust strip — ivory & antique gold */}
      <div className="border-y border-[#ebe3d2] bg-[#faf7f1]">
        <div className="mx-auto grid max-w-[1340px] grid-cols-3 divide-x divide-[#ebe3d2] px-2 sm:px-6 lg:px-10">
          <div className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-center sm:flex-row sm:gap-2.5 sm:py-4 sm:text-left">
            <CacSealIcon size={26} />
            <span className="text-[10px] font-semibold leading-tight text-ink sm:text-xs">CAC Registered Business</span>
          </div>
          <div className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-center sm:flex-row sm:gap-2.5 sm:py-4 sm:text-left">
            <Package size={19} className="shrink-0 text-gold" />
            <span className="text-[10px] font-semibold leading-tight text-ink sm:text-xs">Perfume Oils · Retail &amp; Wholesale</span>
          </div>
          <div className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-center sm:flex-row sm:gap-2.5 sm:py-4 sm:text-left">
            <Truck size={19} className="shrink-0 text-gold" />
            <span className="text-[10px] font-semibold leading-tight text-ink sm:text-xs">Delivery in Nigeria · WhatsApp</span>
          </div>
        </div>
      </div>
    </section>
  );
};
