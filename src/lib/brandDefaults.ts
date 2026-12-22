import type { HeroSlide } from './types';

// Real Ramat Essence Luxe photography curated for the cinematic homepage hero.
// Note: wa-review-6.webp and all wa-review-*.webp screenshots belong in the
// WhatsApp Customer Feedback Gallery ONLY — never in hero slides by default.
export const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    image: '/assets/brand/hero-bottle.webp',
    caption: 'Signature Extrait · Crafted to Make an Entrance',
    position: 'center center',
    mobilePosition: '76% center',
  },
  {
    image: '/assets/brand/hero-lady-yellow.webp',
    caption: 'The Ramat Muse · Bold, Warm & Unforgettable',
    position: 'center 16%',
    mobilePosition: 'center top',
  },
  {
    image: '/assets/brand/hero-pov-lifestyle.webp',
    caption: "POV: One spray and the compliments won't stop.",
    position: 'center center',
    mobilePosition: 'center top',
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
  instagram: 'https://www.instagram.com/ramat_essence',
  tiktok: 'https://www.tiktok.com/@ramatesseceluxe',
  facebook: 'https://www.facebook.com/profile.php?id=61597999071946',
};
