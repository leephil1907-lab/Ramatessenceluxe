import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, MessageCircle, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { CacSealIcon } from './CacBadge';
import { DEFAULT_HERO_SLIDES } from '../lib/brandDefaults';
import type { HeroSlide } from '../lib/types';

const DEFAULT_SUBTEXT = 'Rich, long-wearing fragrances that stay with you from morning meetings to evening parties. Delivered across Nigeria.';
const DEFAULT_HEADLINE = 'Smell Like Luxury. Feel Like Royalty.';
const DEFAULT_SLIDES_SET = [
  '/assets/brand/hero-golden-morning.webp',
  '/assets/brand/hero-gold-signature.webp',
  '/assets/products/velvet-dominion-pure-perfume-oil-30ml.webp',
  '/assets/products/oud-inferno-concentrated-oil-20ml.webp',
];

const slideVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir >= 0 ? 56 : -56 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir >= 0 ? -56 : 56 }),
};

export const CinematicHero: React.FC = () => {
  const { config } = useStore();

  const slides: HeroSlide[] = useMemo(() => {
    const raw = Array.isArray(config.brand.heroSlides) ? config.brand.heroSlides : [];
    // Perfume bottles / product bottle shots only in default hero — never model-only lady, bags, flyers or POV text banners.
    const clean = raw.filter(
      (s) =>
        s &&
        typeof s.image === 'string' &&
        !/hero-pov-lifestyle|hero-gift-luxury|brand-signature-flyer|hero-bottle|hero-lady-yellow|\/wa-review-/i.test(s.image)
    );
    if (!clean.length) return DEFAULT_HERO_SLIDES;
    // On desktop/mobile we render whatever allowed order is in settings, but default slides stay bottle-led.
    return clean;
  }, [config.brand.heroSlides]);

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [isBelowLg, setIsBelowLg] = useState<boolean>(() => typeof window !== 'undefined' && window.innerWidth < 1024);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const onChange = (e: MediaQueryListEvent) => setIsBelowLg(e.matches);
    setIsBelowLg(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [index, slides.length]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const timer = setInterval(() => {
      setDirection(1);
      setIndex((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [paused, slides.length]);

  const goTo = (nextIdx: number, dir: number) => {
    setDirection(dir);
    setIndex(((nextIdx % slides.length) + slides.length) % slides.length);
  };

  const safeIndex = index < slides.length ? index : 0;
  const current = slides[safeIndex] || DEFAULT_HERO_SLIDES[0];
  const slidePosition = (isBelowLg ? (current.mobilePosition || current.position) : (current.position || current.mobilePosition)) || 'center center';

  const headline = config.brand.heroTitle && config.brand.heroTitle.trim() ? config.brand.heroTitle : DEFAULT_HEADLINE;
  const isDefaultHeadline = headline.trim() === DEFAULT_HEADLINE;
  const rawSub = config.brand.heroSubtitle || '';
  const subtext = !rawSub.trim() || rawSub.includes('CAC-registered') || /delivered nationwide/i.test(rawSub) ? DEFAULT_SUBTEXT : rawSub;

  const whatsappDigits = config.contact.whatsappDigits || config.contact.whatsapp || '2349066197997';
  const whatsappUrl = waLink(whatsappDigits, 'Hello Ramat Essence Luxe! I would like to order perfume oils.');

  void DEFAULT_SLIDES_SET;

  return (
    <section className="relative w-full overflow-hidden bg-white">
      <div className="mx-auto max-w-[1340px] px-4 pt-3 pb-3 sm:px-8 sm:pt-8 sm:pb-9 lg:px-10 lg:pt-10 lg:pb-11">
        <div className="flex flex-col lg:grid lg:grid-cols-12 lg:items-center lg:gap-10">
          {/* Copy side — exact supplied copy, compact so phones see bottle in first screen */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="order-1 min-w-0 lg:col-span-5"
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold sm:text-xs sm:tracking-[0.24em]">
              PERFUME OILS · SPRAYS · GIFT SETS
            </p>

            <h1 className="mt-1.5 font-editorial text-[30px] font-bold leading-[1.06] tracking-tight text-ink sm:mt-3 sm:text-[46px] lg:text-[52px] xl:text-[58px]">
              {isDefaultHeadline ? (
                <>
                  Smell Like <span className="text-gold">Luxury.</span> Feel Like <span className="italic text-gold">Royalty.</span>
                </>
              ) : (
                headline
              )}
            </h1>

            <p className="mt-2 max-w-lg text-[12.5px] leading-[1.5] text-stone-600 sm:mt-3.5 sm:text-[15px] lg:text-[16px] lg:leading-[1.65]">
              {subtext}
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-5 sm:flex sm:flex-wrap sm:gap-3">
              <Link
                to="/#best-sellers"
                className="btn-obsidian inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-2.5 text-[11px] font-semibold whitespace-nowrap sm:px-6 sm:py-3.5 sm:text-xs"
              >
                <span>Shop Best Sellers</span> <ArrowRight size={14} className="hidden shrink-0 sm:inline" />
              </Link>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#d6cbb4] bg-white px-2.5 py-2.5 text-[11px] font-semibold whitespace-nowrap text-ink transition hover:border-gold hover:bg-cream sm:px-6 sm:py-3.5 sm:text-xs"
              >
                <MessageCircle size={14} className="shrink-0 text-[#1d8a54]" /> <span>Order on WhatsApp</span>
              </a>
            </div>

            <Link to="/shop" className="mt-4 hidden items-center gap-1.5 text-xs font-semibold text-stone-700 transition hover:text-gold lg:inline-flex">
              Explore all fragrances &amp; sets <ArrowRight size={13} />
            </Link>
          </motion.div>

          {/* Bottle-led framer-motion slide carousel */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
            className="order-2 mt-3.5 w-full min-w-0 lg:col-span-7 lg:mt-0"
          >
            <div
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onFocusCapture={() => setPaused(true)}
              onBlurCapture={() => setPaused(false)}
              aria-label="Ramat Essence Luxe perfume bottle carousel"
              aria-roledescription="carousel"
              className="overflow-hidden rounded-2xl border border-[#e5dac5] bg-white shadow-[0_16px_36px_-24px_rgba(45,34,16,0.24)]"
            >
              <div className="relative h-[220px] w-full overflow-hidden bg-[#f5f0e6] sm:h-[320px] lg:h-auto lg:aspect-[16/10] xl:aspect-[4/3]">
                <AnimatePresence initial={false} custom={direction}>
                  <motion.div
                    key={`${current.image}-${safeIndex}`}
                    custom={direction}
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0"
                  >
                    {/* Blurred cover fill behind the fully-fitted bottle photo, so the
                        noted images are never cropped (caps/bases stay in frame). */}
                    <img
                      src={current.image}
                      alt=""
                      aria-hidden="true"
                      style={{ objectPosition: slidePosition }}
                      className="absolute inset-0 h-full w-full scale-110 object-cover opacity-75 blur-[6px]"
                    />
                    <img
                      src={current.image}
                      alt={current.caption || 'Ramat Essence Luxe perfume bottle'}
                      className="absolute inset-0 h-full w-full object-contain"
                    />
                  </motion.div>
                </AnimatePresence>

                <div className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#eadfc9] bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-ink shadow-sm sm:left-4 sm:top-4 sm:px-3.5 sm:py-1.5 sm:text-xs">
                  <Sparkles size={11} className="text-gold sm:h-3.5 sm:w-3.5" />
                  <span>Find your signature scent</span>
                </div>

                {slides.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous hero slide"
                      onClick={() => goTo(safeIndex - 1, -1)}
                      className="absolute bottom-3 left-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#e6dcc8] bg-white/95 text-ink shadow-sm transition hover:border-gold hover:bg-cream sm:bottom-auto sm:left-4 sm:top-1/2 sm:h-10 sm:w-10 sm:-translate-y-1/2"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Next hero slide"
                      onClick={() => goTo(safeIndex + 1, 1)}
                      className="absolute bottom-3 right-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#e6dcc8] bg-white/95 text-ink shadow-sm transition hover:border-gold hover:bg-cream sm:bottom-auto sm:right-4 sm:top-1/2 sm:h-10 sm:w-10 sm:-translate-y-1/2"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#efe8d9] bg-white px-3.5 py-1.5 sm:px-5 sm:py-3">
                <p className="min-w-0 flex-1 truncate font-editorial text-[14px] font-semibold text-ink sm:text-lg">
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

          {/* Single CAC emblem near the top + exact trust line */}
          <div className="order-3 mt-3 flex w-full min-w-0 items-center justify-center gap-2 rounded-xl border border-[#ebe3d2] bg-[#faf7f1] px-3 py-2 lg:col-span-12 lg:mt-7 lg:py-3">
            <CacSealIcon size={22} />
            <p className="text-center text-[10.5px] font-semibold leading-snug text-ink sm:text-xs">
              CAC Registered · Nationwide Delivery · Paystack &amp; Bank Transfer
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
