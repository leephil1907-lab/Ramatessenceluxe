import type { HeroSlide } from './types';

// Real Ramat Essence Luxe photography curated for the cinematic homepage hero.
// Note: wa-review-6.webp and all wa-review-*.webp screenshots belong in the
// WhatsApp Customer Feedback Gallery ONLY — never in hero slides by default.
export const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    image: '/assets/brand/hero-golden-morning.webp',
    caption: 'Golden Morning · Signature Bottle',
    position: 'center center',
    mobilePosition: 'center center',
  },
  {
    image: '/assets/brand/hero-gold-signature.webp',
    caption: 'House Signature · Gold Medallion Flacon',
    position: 'center center',
    mobilePosition: 'center 32%',
  },
  {
    image: '/assets/products/velvet-dominion-pure-perfume-oil-30ml.webp',
    caption: 'Velvet Dominion · 30ml Perfume Oil',
    position: 'center center',
    mobilePosition: 'center 32%',
  },
  {
    image: '/assets/products/oud-inferno-concentrated-oil-20ml.webp',
    caption: 'Oud Inferno · 20ml Perfume Oil',
    position: 'center center',
    mobilePosition: 'center 32%',
  },
  {
    image: '/assets/products/eden-royale-eau-de-parfum-50ml.webp',
    caption: 'Eden Royale · 50ml Eau de Parfum',
    position: 'center center',
    mobilePosition: 'center 32%',
  },
];

export const DEFAULT_REVIEWS_GALLERY: string[] = [
  '/assets/brand/wa-review-1.webp',
  '/assets/brand/wa-review-2.webp',
  '/assets/brand/wa-review-3.webp',
  '/assets/brand/wa-review-4.webp',
  '/assets/brand/wa-review-5.webp',
  '/assets/brand/wa-review-6.webp',
  '/assets/brand/wa-review-7.webp',
];

export const VERIFIED_SOCIAL = {
  instagram: 'https://www.instagram.com/ramatessenceluxe',
  googleBusiness: 'https://maps.app.goo.gl/wLdWUsgu3LgF5djXA?g_st=ac',
  tiktok: 'https://www.tiktok.com/@ramatesseceluxe',
  facebook: 'https://www.facebook.com/profile.php?id=61597999071946',
};
