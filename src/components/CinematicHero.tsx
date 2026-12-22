import React, { useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, MessageCircle, Sparkles, Truck } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { CacBadge, CacSealIcon } from './CacBadge';
import { formatNgn } from '../lib/api';
import { DEFAULT_HERO_SLIDES } from '../lib/brandDefaults';

export const CinematicHero: React.FC = () => {
  const { config } = useStore();
  const rawSlides = Array.isArray(config.brand.heroSlides) ? config.brand.heroSlides : [];
  const cleanSlides = rawSlides.filter((s) => s && s.image && !/hero-pov-lifestyle|hero-gift-luxury|brand-signature-flyer/i.test(s.image));
  const slides = cleanSlides.length ? cleanSlides : DEFAULT_HERO_SLIDES;

  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setSlideIdx(0);
  }, [slides.length]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const t = setInterval(() => setSlideIdx((i) => (i + 1) % slides.length), 4200);
    return () => clearInterval(t);
  }, [paused, slides.length]);

  const activeSlide = slides[slideIdx % slides.length];
  const defaultTagline = 'Smell Like Luxury. Feel Like Royalty.';
  const tagline = config.brand.tagline || defaultTagline;
  const freeThreshold = config.delivery?.freeShippingThresholdNgn || 120000;
  const whatsappUrl = waLink(config.contact.whatsappDigits || config.contact.whatsapp, 'Hello Ramat Essence Luxe! I would love to order a fragrance.');

  const marqueeItems = [
    'Smell Like Luxury. Feel Like Royalty.',
    config.brand.slogan || 'Evoke the essence of uniqueness',
    `CAC Registered Business · BN ${(config.brand.cacRegNumber || '8147467')}`,
    'Nationwide Delivery Across Nigeria',
    `Free Delivery on Orders Above ${formatNgn(freeThreshold)}`,
  ];

  return (
    <section className="relative w-full overflow-hidden bg-white">
      {/* Bright white, ivory & golden light stage */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 12% 18%, rgba(247,191,23,0.18) 0%, rgba(255,250,235,0.5) 34%, rgba(255,255,255,0) 62%), radial-gradient(ellipse at 88% 30%, rgba(255,205,56,0.24) 0%, rgba(255,248,225,0.55) 38%, rgba(255,255,255,0) 66%), linear-gradient(180deg, #fffdf7 0%, #ffffff 70%)',
        }}
      />

      {/* Drifting golden orbs (lively framer-motion motion) */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 top-10 h-72 w-72 rounded-full bg-amber/15 blur-3xl"
        animate={{ x: [0, 36, 0], y: [0, -22, 0], scale: [1, 1.12, 1] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 bottom-20 h-80 w-80 rounded-full bg-gold-soft/25 blur-3xl"
        animate={{ x: [0, -30, 0], y: [0, 26, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="relative mx-auto max-w-[1340px] px-4 pb-10 pt-7 sm:px-8 sm:pt-10 lg:px-10 lg:pb-14 lg:pt-12">
        <div className="grid items-center gap-9 lg:grid-cols-12 lg:gap-10">
          {/* Marketing write-up side */}
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 xl:col-span-6"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <CacBadge tone="white" />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ead59e] bg-white px-3 py-2 text-[11px] font-bold text-ink">
                <BadgeCheck size={13} className="text-gold" /> Proudly Nigerian
              </span>
            </div>

            <motion.p
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.12, duration: 0.5 }}
              className="mt-5 text-[11px] font-bold uppercase tracking-[0.28em] text-gold sm:text-xs"
            >
              {config.brand.slogan || 'Evoke the essence of uniqueness'}
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="mt-3 font-editorial text-[46px] font-bold leading-[0.98] tracking-tight text-ink sm:text-[64px] xl:text-[76px]"
            >
              {tagline === defaultTagline ? (
                <>
                  Smell Like <span className="text-gold">Luxury.</span>
                  <br />
                  Feel Like <span className="italic text-[#d99a0a]">Royalty.</span>
                </>
              ) : (
                tagline
              )}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, duration: 0.55 }}
              className="mt-5 max-w-xl text-sm leading-[1.75] text-stone-600 sm:text-[15.5px]"
            >
              {config.brand.heroSubtitle}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.36, duration: 0.55 }}
              className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
            >
              <Link
                to="/shop"
                className="btn-gold inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-xs font-bold uppercase tracking-[0.14em] sm:py-4 sm:text-[13px]"
              >
                Shop Our Collection <ArrowRight size={16} />
              </Link>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#cddfcb] bg-white px-6 py-3 text-xs font-bold uppercase tracking-[0.12em] text-[#15803d] transition hover:border-[#25D366] hover:bg-[#f2fff6] sm:py-3.5 sm:text-[13px]"
              >
                <MessageCircle size={17} className="text-[#25D366]" /> Order on WhatsApp
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.46, duration: 0.6 }}
              className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-semibold text-stone-700"
            >
              <span className="inline-flex items-center gap-1.5">
                <Truck size={15} className="text-gold" /> Nationwide Delivery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles size={14} className="text-gold" /> Free Delivery Over {formatNgn(freeThreshold)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CacSealIcon size={18} /> BN {config.brand.cacRegNumber || '8147467'}
              </span>
            </motion.div>
          </motion.div>

          {/* Muse portrait side: lady in yellow in an ivory-gold arch frame */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto w-full max-w-[410px] sm:max-w-[480px] lg:col-span-5 xl:col-span-6 xl:max-w-[520px]"
          >
            {/* Rotating golden aura rings behind her */}
            <motion.svg
              aria-hidden="true"
              viewBox="0 0 200 200"
              className="pointer-events-none absolute -inset-4 h-[calc(100%+32px)] w-[calc(100%+32px)] opacity-45"
              animate={{ rotate: 360 }}
              transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
            >
              <circle cx="100" cy="100" r="96" fill="none" stroke="#e5b53c" strokeWidth="0.8" strokeDasharray="4 6" />
            </motion.svg>

            <div className="relative overflow-hidden rounded-t-[190px] rounded-b-[34px] border-[5px] border-[#f5c945] bg-[#f3eadb] shadow-[0_32px_70px_-24px_rgba(185,138,47,0.55)] sm:rounded-t-[240px]">
              <motion.img
                src="/assets/brand/hero-lady-yellow.webp"
                alt="Ramat Essence Luxe muse in her signature yellow sweater — Smell Like Luxury, Feel Like Royalty"
                initial={{ scale: 1.08 }}
                animate={{ scale: 1 }}
                transition={{ duration: 1.4, ease: 'easeOut' }}
                className="aspect-[4/5] w-full object-cover object-[center_18%] brightness-[1.07] contrast-[1.03]"
              />

              {/* Soft sunlight veil */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#fff7db]/20 via-transparent to-[#fff6d6]/10" />

              {/* Periodic cinematic light sheen */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 rotate-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                animate={{ x: ['0%', '420%'] }}
                transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 5.5, ease: 'easeInOut' }}
              />
            </div>

            {/* Floating signature tag */}
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -top-2 right-1 rounded-2xl border border-[#ecd48c] bg-white px-3.5 py-2.5 text-center shadow-[0_14px_30px_-14px_rgba(185,138,47,0.45)] sm:-right-3 sm:top-10"
            >
              <p className="text-[10px] font-bold uppercase tracking-widest text-gold">Evoke Your</p>
              <p className="font-editorial text-lg font-bold leading-tight text-ink">Own Essence</p>
            </motion.div>

            {/* Live heroSlides showcase card — visibly rotates admin-edited slides from Settings */}
            {activeSlide && (
              <div
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                className="absolute bottom-3 left-3 w-[196px] rounded-2xl border border-[#ecd48c] bg-white/95 p-2 shadow-[0_18px_40px_-18px_rgba(185,138,47,0.35)] backdrop-blur-sm sm:-left-6 sm:bottom-6 sm:w-[248px] sm:p-2.5"
              >
                <div className="block">
                  <Link to="/shop" className="block">
                    <div className="relative h-20 w-full overflow-hidden rounded-xl bg-cream sm:h-28">
                      <AnimatePresence mode="wait">
                        <motion.img
                          key={activeSlide.image + slideIdx}
                          src={activeSlide.image}
                          alt={activeSlide.caption || 'Ramat Essence Luxe highlight'}
                          initial={{ opacity: 0, scale: 1.1 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.98 }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                          style={{
                            objectPosition:
                              typeof window !== 'undefined' && window.innerWidth < 640
                                ? activeSlide.mobilePosition || activeSlide.position || 'center'
                                : activeSlide.position || 'center',
                          }}
                          className="h-full w-full object-cover"
                        />
                      </AnimatePresence>
                    </div>
                  </Link>
                  <div className="mt-2 px-1 pb-0.5">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-gold">Inside Ramat Luxe</p>
                    <Link to="/shop" className="mt-0.5 line-clamp-2 block text-[11px] font-bold leading-snug text-ink sm:text-xs">
                      {activeSlide.caption || config.brand.name}
                    </Link>
                    {slides.length > 1 && (
                      <div className="mt-1.5 flex items-center gap-1.5">
                        {slides.map((s, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setSlideIdx(i)}
                            aria-label={`Show highlight ${i + 1}`}
                            className={`h-1.5 rounded-full transition-all ${i === slideIdx ? 'w-5 bg-gold' : 'w-1.5 bg-[#ead9b0]'}`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </div>

      {/* Sunny yellow & gold marquee ribbon */}
      <div className="relative overflow-hidden border-y border-[#e4a60b] bg-gradient-to-r from-[#f7bf17] via-[#ffd859] to-[#f7bf17] py-3 text-ink">
        <motion.div
          className="flex w-max items-center"
          animate={{ x: ['0%', '-50%'] }}
          transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        >
          {[0, 1].map((copy) => (
            <div key={copy} className="flex items-center" aria-hidden={copy === 1}>
              {[...marqueeItems, ...marqueeItems].map((text, i) => (
                <span key={`${copy}-${i}`} className="mx-5 flex items-center gap-5 text-xs font-bold uppercase tracking-[0.16em] sm:text-[13px]">
                  <span>{text}</span>
                  <span className="text-[#a87415]">✦</span>
                </span>
              ))}
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};
