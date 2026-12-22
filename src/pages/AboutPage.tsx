import React from 'react';
import { ArrowRight, Heart, Mail, MessageCircle, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { Link, waLink } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';
import { VERIFIED_SOCIAL } from '../lib/brandDefaults';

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
    { key: 'instagram' as const, label: 'Instagram', handle: '@ramat_essence', url: config.social.instagram || VERIFIED_SOCIAL.instagram },
    { key: 'tiktok' as const, label: 'TikTok', handle: '@ramatesseceluxe', url: config.social.tiktok || VERIFIED_SOCIAL.tiktok },
    { key: 'facebook' as const, label: 'Facebook', handle: 'Ramat Essence Luxe', url: config.social.facebook || VERIFIED_SOCIAL.facebook },
  ];

  return (
    <div>
      <section className="bg-obsidian text-white">
        <div className="mx-auto grid max-w-[1360px] items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-2 lg:px-10 lg:py-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">Our Maison · {config.brand.slogan || 'Evoke the essence of uniqueness'}</p>
            <h1 className="mt-4 font-editorial text-4xl leading-[1.08] font-bold sm:text-6xl">{config.brand.tagline}</h1>
            <p className="mt-6 text-sm leading-[1.9] text-white/80 sm:text-base">
              Ramat Essence Luxe is an online-first luxury fragrance house inspired by warmth, royalty and unmistakable presence. We curate long-wearing perfume extraits, concentrated alcohol-free perfume oils and thoughtfully designed gift sets — made to shine in Nigeria’s vibrant, tropical climate.
            </p>
            <p className="mt-4 text-sm leading-[1.9] text-white/80">
              Every order is packed with care and delivered nationwide through trusted logistics partners. Shop online in Naira with transparent pricing, and reach our team directly on WhatsApp for personal scent advice.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 border border-gold/45 bg-gold/10 px-3.5 py-2 text-xs font-bold text-gold-soft">
                <ShieldCheck size={15} className="text-amber" /> {cacLabel}
              </span>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/shop" className="btn-gold inline-flex items-center gap-2 px-6 py-3.5 text-xs font-bold uppercase tracking-widest sm:px-7">
                Shop Collection <ArrowRight size={14} />
              </Link>
              <Link to="/contact" className="inline-flex items-center gap-2 border border-white/25 px-5 py-3.5 text-xs font-bold uppercase tracking-widest text-white hover:border-amber hover:text-amber sm:px-6">
                Talk to Us
              </Link>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <img
              src="/assets/brand/hero-lady-yellow.webp"
              alt="Ramat Essence Luxe muse in a signature mustard-yellow sweater — real brand portrait"
              className="aspect-[4/5] w-full rounded-sm border border-gold/25 object-cover object-[center_12%] shadow-2xl"
            />
            <div className="mt-4 overflow-hidden rounded-sm border border-white/10 bg-[#1b1612]">
              <img
                src="/assets/brand/hero-bottle.webp"
                alt="Ramat Essence Luxe signature gold bottle on dark marble"
                className="aspect-[16/8] w-full object-cover object-center"
              />
              <p className="px-4 py-3 text-center font-editorial text-sm italic text-gold-soft">Signature Ramat Essence Luxe bottle — crafted for presence.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Real brand photography & signature flyer — no stock/AI lifestyle stand-ins */}
      <section className="border-b border-sand bg-cream py-14 sm:py-16">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
          <div className="grid items-center gap-8 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="text-xs font-bold uppercase tracking-[0.26em] text-gold">The Signature Flyer</p>
              <h2 className="mt-3 font-editorial text-3xl font-bold text-ink sm:text-4xl">Your Presence Deserves a Signature Scent</h2>
              <p className="mt-4 text-sm leading-relaxed text-stone-700">
                From everyday perfumes to rich perfume oils and bespoke gift sets, every blend is curated to leave a lasting impression. Chat with us on WhatsApp to explore current availability, original blended inspirations and doorstep delivery options.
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
            </div>
            <div className="md:col-span-7">
              <img
                src="/assets/brand/brand-signature-flyer.webp"
                alt="Official Ramat Essence Luxe signature scent flyer with WhatsApp contact details"
                className="mx-auto max-h-[560px] w-auto max-w-full rounded-sm border border-gold-soft/50 bg-white object-contain shadow-sm"
              />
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
        <div className="mt-12 grid gap-6 rounded-sm bg-obsidian p-7 text-white sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold">Verified Business Profiles</p>
            <h3 className="mt-3 font-editorial text-3xl font-bold text-white sm:text-4xl">Follow the House of Ramat Essence Luxe</h3>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70">
              Follow our exact official pages for new arrivals, customer clips and live restock updates. For emails, our one official address is <strong className="text-white">{email}</strong> — also the Gmail linked to our Google Business presence.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {socialLinks.map((s) => (
                <a
                  key={s.key}
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 border border-white/15 bg-white/[0.03] px-4 py-3 text-xs font-semibold text-gold-soft transition hover:border-amber hover:text-amber"
                >
                  <SocialMark name={s.key} />
                  <span>{s.label} <span className="font-normal text-white/60">· {s.handle}</span></span>
                </a>
              ))}
            </div>
          </div>
          <div className="border border-gold/30 bg-white/[0.03] p-6 text-center lg:col-span-5">
            <img src="/assets/brand/medallion.png" alt="Ramat Essence Luxe gold seal" className="mx-auto h-24 w-24 object-contain sm:h-28 sm:w-28" />
            <p className="mt-3 font-editorial text-2xl font-bold text-gold-soft">{cacLabel}</p>
            <p className="mt-2 text-xs leading-relaxed text-white/70">Priced transparently in Naira (₦) · Nationwide delivery across Nigeria</p>
          </div>
        </div>
      </section>
    </div>
  );
};
