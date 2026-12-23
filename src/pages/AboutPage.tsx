import React from 'react';
import { ArrowRight, Heart, Mail, MessageCircle, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { Link, waLink } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';
import { VERIFIED_SOCIAL } from '../lib/brandDefaults';
import { CacBadge } from '../components/CacBadge';

function SocialMark({ name }: { name: 'instagram' | 'tiktok' | 'facebook' }) {
  if (name === 'instagram') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  if (name === 'tiktok') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14C17.17 2.1 16.3 2 15.29 2 12.1 2 11 3.66 11 6.5v3H8v4h3v7.5h3V13.5z" />
    </svg>
  );
}

export const AboutPage: React.FC = () => {
  const { config } = useStore();
  usePageMeta('Our Story — Ramat Essence Luxe', 'Ramat Essence Luxe is a CAC-registered luxury fragrance brand in Nigeria offering concentrated perfume oils, extraits and gift sets with nationwide delivery.');

  const cacLabel = config.brand.cacLabel || 'CAC Registered Business';
  const email = config.contact.email || 'ramatluxeessence44@gmail.com';
  const socialLinks = [
    { key: 'instagram' as const, label: 'Instagram', handle: '@ramatessenceluxe', url: config.social.instagram || VERIFIED_SOCIAL.instagram },
    { key: 'tiktok' as const, label: 'TikTok', handle: '@ramatesseceluxe', url: config.social.tiktok || VERIFIED_SOCIAL.tiktok },
    { key: 'facebook' as const, label: 'Facebook', handle: 'Ramat Essence Luxe', url: config.social.facebook || VERIFIED_SOCIAL.facebook },
  ];

  return (
    <div>
      <section className="bg-gradient-to-br from-[#fff4cf] via-[#fffaf0] to-white text-ink border-b border-[#efdfba]">
        <div className="mx-auto grid max-w-[1360px] items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-2 lg:px-10 lg:py-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">Our Maison · {config.brand.slogan || 'Evoke the essence of uniqueness'}</p>
            <h1 className="mt-4 font-editorial text-4xl leading-[1.08] font-bold sm:text-6xl">{config.brand.tagline}</h1>
            <p className="mt-6 text-sm leading-[1.9] text-stone-700 sm:text-base">
              Ramat Essence Luxe is an online-first luxury fragrance house inspired by warmth, royalty and unmistakable presence. We curate long-wearing perfume extraits, concentrated alcohol-free perfume oils and thoughtfully designed gift sets — made to shine in Nigeria’s vibrant, tropical climate.
            </p>
            <p className="mt-4 text-sm leading-[1.9] text-stone-700">
              Every order is packed with care — Ramat Essence Luxe perfume oils for retail and wholesale, with delivery in Nigeria. Order on WhatsApp or online in Naira and reach our team directly for personal scent advice.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <CacBadge tone="white" />
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/shop" className="btn-gold inline-flex items-center gap-2 px-6 py-3.5 text-xs font-bold uppercase tracking-widest sm:px-7">
                Shop Collection <ArrowRight size={14} />
              </Link>
              <Link to="/contact" className="inline-flex items-center gap-2 rounded-full border border-[#dfc584] bg-white px-6 py-3.5 text-xs font-bold uppercase tracking-widest text-ink transition hover:border-gold hover:bg-[#fff8e2]">
                Talk to Us
              </Link>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <img
              src="/assets/brand/hero-lady-yellow.webp"
              alt="Ramat Essence Luxe muse in a signature mustard-yellow sweater — real brand portrait"
              className="mx-auto aspect-[4/5] w-full max-w-[280px] rounded-2xl border border-[#e5dac4] object-cover object-[center_12%] shadow-lg sm:max-w-[340px] lg:max-w-none lg:rounded-3xl"
            />
            <div className="mt-4 overflow-hidden rounded-2xl border border-[#ead49b] bg-white shadow-sm">
              <img
                src="/assets/brand/hero-gold-signature.webp"
                alt="Ramat Essence Luxe signature gold bottle on white marble"
                className="aspect-[4/3] w-full object-cover object-center"
              />
              <p className="px-4 py-3 text-center font-editorial text-sm italic text-gold">Signature Ramat Essence Luxe bottle — crafted for presence.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Bright studio photography collage — our own Ramat Essence Luxe bottles */}
      <section className="border-b border-sand bg-cream py-14 sm:py-16">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
          <div className="grid items-center gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="text-xs font-bold uppercase tracking-[0.26em] text-gold">The Ramat Signature</p>
              <h2 className="mt-3 font-editorial text-3xl font-bold text-ink sm:text-4xl">Your Presence Deserves a Signature Scent</h2>
              <p className="mt-4 text-sm leading-relaxed text-stone-700">
                From signature eau de parfums to rich concentrated perfume oils and curated gift sets, every bottle is crafted to leave a lasting impression. Chat with us on WhatsApp to discover your blend and arrange delivery in Nigeria.
              </p>
              <div className="mt-6 space-y-3 text-sm">
                <a href={`mailto:${email}`} className="flex items-center gap-2.5 font-semibold text-ink transition hover:text-gold">
                  <Mail size={16} className="shrink-0 text-gold" /> <span className="break-all">{email}</span>
                </a>
                {config.contact.whatsappDigits && (
                  <a href={waLink(config.contact.whatsappDigits)} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 font-semibold text-ink transition hover:text-gold">
                    <MessageCircle size={16} className="shrink-0 text-[#1ebe5d]" /> {config.contact.whatsappDisplay || '+234 906 619 7997'}
                  </a>
                )}
              </div>
              <div className="mt-7">
                <CacBadge tone="white" />
              </div>
            </div>
            <div className="md:col-span-7">
              <div className="grid grid-cols-2 gap-3 sm:gap-5">
                {[
                  { src: '/assets/products/mixed-fragrance-quilted-crystal.webp', alt: 'Mixed Fragrance Quilted Crystal bottle on white marble', label: 'Mixed Fragrance · 50ml' },
                  { src: '/assets/products/velvet-dominion-pure-perfume-oil-30ml.webp', alt: 'Velvet Dominion 30ml perfume oil on white marble', label: 'Velvet Dominion Oil · 30ml' },
                  { src: '/assets/products/eden-royale-eau-de-parfum-50ml.webp', alt: 'Eden Royale Eau de Parfum on white marble', label: 'Eden Royale EDP · 50ml' },
                  { src: '/assets/products/yum-boujee-marshmallow-81-50ml.webp', alt: 'Yum Boujee Marshmallow pink perfume bottle on white marble', label: 'Yum Boujee · 50ml' },
                ].map((item) => (
                  <Link key={item.src} to="/shop" className="group overflow-hidden rounded-2xl border border-[#ecd698] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
                    <img src={item.src} alt={item.alt} className="aspect-square sm:aspect-[4/5] w-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
                    <p className="px-3 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-gold sm:text-xs">{item.label}</p>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1360px] px-5 py-14 sm:px-8 sm:py-16 lg:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">What We Stand For</p>
          <h2 className="mt-3 font-editorial text-3xl font-bold text-ink sm:text-5xl">Luxury With Honesty at Its Core</h2>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: <ShieldCheck className="text-gold" size={22} />, title: cacLabel, text: 'Formally registered with Nigeria’s Corporate Affairs Commission — an accountable business name you can buy from with confidence.' },
            { icon: <Sparkles className="text-gold" size={22} />, title: 'Rich Concentration', text: 'Extraits and concentrated perfume oils chosen for depth, warmth and long wear on skin and fabric.' },
            { icon: <Truck className="text-gold" size={22} />, title: 'Online Store, Nationwide Reach', text: 'We operate online for efficiency — your order ships straight to your doorstep with clear Naira delivery fees.' },
            { icon: <Heart className="text-gold" size={22} />, title: 'Personal Concierge Care', text: 'Real human support via WhatsApp and email for scent matching, gifting and order tracking.' },
          ].map((item) => (
            <div key={item.title} className="border border-sand bg-cream p-6 sm:p-7">
              <div className="flex h-11 w-11 items-center justify-center bg-white">{item.icon}</div>
              <h3 className="mt-5 font-editorial text-xl font-bold text-ink sm:text-2xl">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">{item.text}</p>
            </div>
          ))}
        </div>

        {/* Verified socials, single Gmail, CAC trust — no Maps embed or fake Google links */}
        <div className="mt-12 grid gap-6 rounded-3xl border border-[#e8dfcd] bg-gradient-to-br from-[#f6f1e6] via-white to-white p-7 text-ink shadow-sm sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold">Verified Business Profiles</p>
            <h3 className="mt-3 font-editorial text-3xl font-bold text-ink sm:text-4xl">Follow the House of Ramat Essence Luxe</h3>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-600">
              Follow our official pages for new arrivals, customer clips and live restock updates. For emails, our one official address is <strong className="text-ink">{email}</strong>.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {socialLinks.map((s) => (
                <a
                  key={s.key}
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 rounded-full border border-[#e8d19b] bg-white px-4 py-3 text-xs font-semibold text-ink transition hover:border-gold hover:bg-[#f5efe2]"
                >
                  <SocialMark name={s.key} />
                  <span>{s.label} <span className="font-normal text-stone-500">· {s.handle}</span></span>
                </a>
              ))}
            </div>
          </div>
          <div className="flex flex-col items-center rounded-2xl border border-[#e8d19b] bg-white p-6 text-center shadow-sm lg:col-span-5">
            <img src="/assets/brand/medallion.png" alt="Ramat Essence Luxe gold seal" className="mx-auto h-24 w-24 object-contain sm:h-28 sm:w-28" />
            <div className="mt-3 flex justify-center"><CacBadge tone="cream" /></div>
            <p className="mt-3 text-xs leading-relaxed text-stone-600">Perfume oils, retail & wholesale · Priced transparently in Naira (₦)</p>
          </div>
        </div>
      </section>
    </div>
  );
};
