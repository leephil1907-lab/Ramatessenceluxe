import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, MessageCircle, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { Link, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { DEFAULT_HERO_SLIDES } from '../lib/brandDefaults';
import type { HeroSlide } from '../lib/types';

const KNOWN_RATIOS: Record<string, number> = {
  '/assets/brand/hero-bottle.webp': 1344 / 756,
  '/assets/brand/hero-lady-yellow.webp': 1078 / 1861,
  '/assets/brand/hero-pov-lifestyle.webp': 1080 / 1440,
};

export const CinematicHero: React.FC = () => {
  const { config } = useStore();
  const slides: HeroSlide[] = useMemo(() => {
    const raw = config.brand.heroSlides;
    return Array.isArray(raw) && raw.length ? raw.filter((s) => s && s.image) : DEFAULT_HERO_SLIDES;
  }, [config.brand.heroSlides]);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ratios, setRatios] = useState<Record<string, number>>(KNOWN_RATIOS);
  const checkedRef = useRef<Set<string>>(new Set(Object.keys(KNOWN_RATIOS)));

  // Measure portrait vs landscape aspect ratios of slides (including admin-added photos)
  // so portrait subjects are showcased full-height with a warm ambient backdrop on desktop.
  useEffect(() => {
    slides.forEach((s) => {
      if (checkedRef.current.has(s.image)) return;
      checkedRef.current.add(s.image);
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          setRatios((prev) => ({ ...prev, [s.image]: img.naturalWidth / img.naturalHeight }));
        }
      };
      img.src = s.image;
    });
  }, [slides]);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [index, slides.length]);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length, paused]);

  const safeIndex = index < slides.length ? index : 0;
  const current = slides[safeIndex] || DEFAULT_HERO_SLIDES[0];
  const ratio = ratios[current.image] || (current.image.includes('bottle') ? 1.78 : 0.6);
  const isLandscape = ratio >= 1;
  const pos = current.position || 'center center';
  const mPos = current.mobilePosition || pos;
  const cacText = config.brand.cacLabel || 'CAC Registered Business';

  return (
    <section
      aria-label="Ramat Essence Luxe featured showcase"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="relative h-[680px] w-full overflow-hidden bg-[#14100d] text-white md:h-[640px] lg:h-[680px] xl:h-[700px]">
        <AnimatePresence mode="sync">
          <motion.div
            key={current.image}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.05, ease: 'easeOut' }}
            className="absolute inset-0"
          >
            {/* Ambient blurred wash — fills every edge with colours from the real brand photo */}
            <img
              src={current.image}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-125 object-cover opacity-75 blur-2xl"
            />
            <div className="absolute inset-0 bg-[#14100d]/45" />

            {/* MOBILE photo: portrait fills edge-to-edge at top; landscape shown full without cutting bottle */}
            {isLandscape ? (
              <motion.img
                src={current.image}
                alt={`${current.caption || config.brand.name} — Ramat Essence Luxe`}
                initial={{ scale: 1.08 }}
                animate={{ scale: 1 }}
                transition={{ duration: 7.5, ease: 'easeOut' }}
                style={{ objectPosition: mPos }}
                className="absolute inset-x-0 top-0 h-[56%] w-full object-cover md:hidden"
              />
            ) : (
              <motion.img
                src={current.image}
                alt={`${current.caption || config.brand.name} — Ramat Essence Luxe`}
                initial={{ scale: 1.04, opacity: 0.85 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 7, ease: 'easeOut' }}
                style={{ objectPosition: mPos }}
                className="absolute inset-0 h-full w-full object-contain md:hidden"
              />
            )}

            {/* DESKTOP photo: landscape goes cinematic full-bleed; portrait gets editorial right-side showcase */}
            {isLandscape ? (
              <motion.img
                src={current.image}
                alt={`${current.caption || config.brand.name} — Ramat Essence Luxe`}
                initial={{ scale: 1.07 }}
                animate={{ scale: 1 }}
                transition={{ duration: 8, ease: 'easeOut' }}
                style={{ objectPosition: pos }}
                className="hidden h-full w-full object-cover md:block"
              />
            ) : (
              <div className="absolute inset-y-0 right-0 hidden w-[48%] items-center justify-center md:flex lg:right-[4%] lg:w-[45%]">
                <motion.img
                  src={current.image}
                  alt={`${current.caption || config.brand.name} — Ramat Essence Luxe`}
                  initial={{ scale: 1.05, opacity: 0.8 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 7.5, ease: 'easeOut' }}
                  style={{ objectPosition: pos }}
                  className="h-[92%] w-full object-contain drop-shadow-[0_30px_60px_rgba(0,0,0,0.65)]"
                />
              </div>
            )}

            {/* Legibility gradients — light-touch at the top so faces & banners stay bright */}
            <div
              className="absolute inset-0 md:hidden"
              style={{
                background:
                  'linear-gradient(180deg, rgba(20,16,13,0.18) 0%, rgba(20,16,13,0) 22%, rgba(20,16,13,0.04) 48%, rgba(20,16,13,0.62) 59%, rgba(20,16,13,0.94) 74%, #14100d 100%)',
              }}
            />
            <div
              className="absolute inset-0 hidden md:block"
              style={{
                background: isLandscape
                  ? 'linear-gradient(90deg, rgba(20,16,13,0.94) 0%, rgba(20,16,13,0.8) 32%, rgba(20,16,13,0.42) 58%, rgba(20,16,13,0.1) 100%)'
                  : 'linear-gradient(90deg, rgba(20,16,13,0.94) 0%, rgba(20,16,13,0.85) 34%, rgba(20,16,13,0.3) 62%, rgba(20,16,13,0.25) 100%)',
              }}
            />
          </motion.div>
        </AnimatePresence>

        {/* Shared text overlay — exactly one h1 for SEO & settings */}
        <div className="pointer-events-none absolute inset-0 z-10 flex items-end md:items-center">
          <div className="mx-auto w-full max-w-[1360px] px-5 pb-[76px] sm:px-8 md:px-10 md:pb-0">
            <div className="max-w-[88%] sm:max-w-md md:max-w-[46%] lg:max-w-[540px]">
              <motion.div
                key={`copy-${current.image}`}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.15 }}
              >
                <p className="hidden items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-gold-soft sm:flex">
                  <Sparkles size={12} className="text-amber" />
                  {config.brand.slogan || 'Evoke the essence of uniqueness'}
                </p>
                <h1 className="font-editorial text-[36px] leading-[1.03] font-bold tracking-tight text-white sm:mt-4 sm:text-[54px] lg:text-[66px]">
                  {config.brand.heroTitle || 'Smell Like Luxury. Feel Like Royalty.'}
                </h1>
                <p className="mt-2.5 max-w-lg text-[11px] leading-snug text-white/80 sm:mt-5 sm:text-sm sm:leading-relaxed md:line-clamp-none lg:text-base">
                  {config.brand.heroSubtitle}
                </p>

                <div className="pointer-events-auto mt-4 flex flex-wrap items-center gap-2.5 sm:mt-8 sm:gap-3.5">
                  <Link to="/shop" className="btn-gold inline-flex items-center gap-2 px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] shadow-lg sm:px-7 sm:py-4 sm:text-xs">
                    Shop Collection <ArrowRight size={14} />
                  </Link>
                  {config.contact.whatsappDigits ? (
                    <a
                      href={waLink(config.contact.whatsappDigits, 'Hello Ramat Essence Luxe, I would like help choosing a fragrance.')}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 border border-white/35 bg-obsidian/45 px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-sm transition hover:border-amber hover:text-amber sm:px-6 sm:py-4 sm:text-xs"
                    >
                      <MessageCircle size={14} /> WhatsApp
                    </a>
                  ) : (
                    <Link to="/discovery" className="inline-flex items-center gap-2 border border-white/35 bg-obsidian/45 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                      Discovery Sets
                    </Link>
                  )}
                </div>

                <div className="mt-3.5 hidden flex-wrap items-center gap-3 text-[11px] text-white/85 sm:flex">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-obsidian/60 px-3 py-1 font-semibold text-gold-soft backdrop-blur-sm">
                    <ShieldCheck size={12} className="text-amber" /> {cacText}
                  </span>
                  <span className="hidden items-center gap-1.5 text-white/70 md:inline-flex">
                    Nationwide delivery · Naira (₦) pricing
                  </span>
                </div>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Bottom controls bar */}
        <div className="absolute inset-x-0 bottom-0 z-20">
          <div className="mx-auto flex max-w-[1360px] items-center justify-between px-5 pb-4 sm:px-8 md:px-10 md:pb-7">
            <div className="flex items-center gap-2">
              {slides.map((s, i) => (
                <button
                  key={`${s.image}-${i}`}
                  type="button"
                  aria-label={`Go to slide ${i + 1}`}
                  aria-current={i === safeIndex ? 'true' : undefined}
                  onClick={() => setIndex(i)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${i === safeIndex ? 'w-8 bg-amber' : 'w-3 bg-white/40 hover:bg-white/70'}`}
                />
              ))}
              {current.caption && (
                <span className="ml-3 hidden max-w-xs truncate text-[11px] italic tracking-wide text-white/65 lg:inline">
                  {current.caption}
                </span>
              )}
            </div>
            {slides.length > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous hero slide"
                  onClick={() => setIndex((prev) => (prev - 1 + slides.length) % slides.length)}
                  className="flex h-9 w-9 items-center justify-center border border-white/20 bg-obsidian/60 text-white backdrop-blur-sm transition hover:border-amber hover:text-amber"
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Next hero slide"
                  onClick={() => setIndex((prev) => (prev + 1) % slides.length)}
                  className="flex h-9 w-9 items-center justify-center border border-white/20 bg-obsidian/60 text-white backdrop-blur-sm transition hover:border-amber hover:text-amber"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Bottom trust bar */}
      <div className="border-y border-white/10 bg-[#1a1612] text-white">
        <div className="mx-auto grid max-w-[1360px] grid-cols-1 divide-y divide-white/10 px-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-8 lg:px-10">
          <div className="flex items-center gap-3 py-4 sm:pr-6">
            <ShieldCheck size={18} className="shrink-0 text-amber" />
            <span className="text-xs font-medium text-white/85">{cacText} · Verified online boutique</span>
          </div>
          <div className="flex items-center gap-3 py-4 sm:px-6">
            <Sparkles size={18} className="shrink-0 text-amber" />
            <span className="text-xs font-medium text-white/85">Rich extraits &amp; concentrated perfume oils</span>
          </div>
          <div className="flex items-center gap-3 py-4 sm:pl-6">
            <Truck size={18} className="shrink-0 text-amber" />
            <span className="text-xs font-medium text-white/85">Nationwide doorstep delivery across Nigeria</span>
          </div>
        </div>
      </div>
    </section>
  );
};
