export type ScentMoodKey = 'sweet' | 'bold' | 'soft';

export interface ScentMood {
  key: ScentMoodKey;
  label: 'Sweet' | 'Bold' | 'Soft';
  summary: string;
  matchNote: string;
  slugs: string[];
  variantHighlights: { slug: string; sizes: string[] }[];
}

// Mapped strictly to real active Perfume Oils in our curated 12-item catalog.
export const SCENT_MOODS: Record<ScentMoodKey, ScentMood> = {
  sweet: {
    key: 'sweet',
    label: 'Sweet',
    summary: 'Juicy fruits, honeyed amber and golden vanilla — playful, warm and inviting.',
    matchNote: 'Sweetest picks in the 20ml dropper collection: Sugar Baby, Strawberry and Pineapple — plus Velvet Dominion 30ml.',
    slugs: ['artisan-20ml-oil-dropper-collection', 'velvet-dominion-pure-perfume-oil-50ml'],
    variantHighlights: [
      { slug: 'artisan-20ml-oil-dropper-collection', sizes: ['Sugar Baby · 20ml', 'Strawberry · 20ml', 'Pineapple · 20ml'] },
    ],
  },
  bold: {
    key: 'bold',
    label: 'Bold',
    summary: 'Smoky oud, incense woods and warm pepper — rich scents that command the room.',
    matchNote: 'Bold picks: Oud Inferno 20ml concentrated oil and Club de Nuit Intense 20ml from our dropper collection.',
    slugs: ['oud-inferno-concentrated-oil-20ml', 'artisan-20ml-oil-dropper-collection'],
    variantHighlights: [
      { slug: 'artisan-20ml-oil-dropper-collection', sizes: ['Club de Nuit Intense · 20ml'] },
    ],
  },
  soft: {
    key: 'soft',
    label: 'Soft',
    summary: 'Gentle vanilla musk, soft florals and warm amber — effortless close-to-skin elegance.',
    matchNote: 'Soft picks: our 12ml Yellow Cap roll-on (choose your soft mood on WhatsApp after ordering) and Velvet Dominion 30ml.',
    slugs: ['signature-yellow-cap-pure-perfume-oil-12ml', 'velvet-dominion-pure-perfume-oil-50ml'],
    variantHighlights: [],
  },
};

export const SCENT_MOOD_LIST: ScentMood[] = [SCENT_MOODS.sweet, SCENT_MOODS.bold, SCENT_MOODS.soft];

export function normalizeMoodParam(raw: string | null | undefined): ScentMoodKey | '' {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'sweet' || v === 'bold' || v === 'soft') return v;
  return '';
}
