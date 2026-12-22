import type { HeroSlide } from './types';

// Real Ramat Essence Luxe photography curated for the cinematic homepage hero.
// Note: wa-review-6.webp and all wa-review-*.webp screenshots belong in the
// WhatsApp Customer Feedback Gallery ONLY — never in hero slides by default.
export const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    image: '/assets/brand/hero-lady-yellow.webp',
    caption: 'The Ramat Muse · Confidence in Yellow',
    position: 'center 8%',
    mobilePosition: 'center 8%',
  },
  {
    image: '/assets/brand/hero-golden-morning.webp',
    caption: 'Golden Morning · Perfume Oils',
    position: '100% center',
    mobilePosition: '100% center',
  },
  {
    image: '/assets/brand/hero-gold-signature.webp',
    caption: 'House Signature Gold Flacon',
    position: 'center center',
    mobilePosition: 'center center',
  },
  {
    image: '/assets/products/mixed-fragrance-quilted-crystal.webp',
    caption: 'Mixed Fragrance · Quilted Crystal',
    position: 'center center',
    mobilePosition: 'center center',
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
