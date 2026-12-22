import React, { useState } from 'react';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import type { Product } from '../lib/types';
import { formatNgn } from '../lib/api';
import { Link } from '../lib/router';
import { useStore } from '../lib/store';
import { Stars } from './Stars';

const PLACEHOLDER = '/assets/brand/placeholder-1000x1250.svg';

export const ProductCard: React.FC<{ product: Product; compact?: boolean }> = ({ product }) => {
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const [imgSrc, setImgSrc] = useState(product.imageUrl || PLACEHOLDER);
  const saved = wishlist.includes(product.id);
  const label = product.badge || (product.bestseller ? 'Bestseller' : product.newArrival ? 'New Arrival' : product.featured ? 'Featured' : '');

  return (
    <article className="group flex flex-col border border-[#ede5d8] bg-paper transition-shadow duration-300 hover:shadow-[0_16px_40px_rgba(20,16,13,0.08)]">
      <div className="relative aspect-[4/5] overflow-hidden bg-[#f3efe8]">
        <Link to={`/product/${encodeURIComponent(product.slug)}`} className="block h-full w-full" aria-label={product.name}>
          <img
            src={imgSrc}
            alt={product.name}
            loading="lazy"
            onError={() => { if (imgSrc !== PLACEHOLDER) setImgSrc(PLACEHOLDER); }}
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </Link>
        {label && (
          <span className="pointer-events-none absolute top-3 left-3 bg-obsidian/85 px-2.5 py-1 text-[11px] font-medium tracking-wide text-gold-soft backdrop-blur-sm">
            {label}
          </span>
        )}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
            title={saved ? 'Saved to wishlist' : 'Save to wishlist'}
            className="flex h-10 w-10 items-center justify-center bg-white text-ink shadow-sm transition hover:bg-cream"
          >
            <Heart size={17} className={saved ? 'fill-[#b98a2f] text-[#b98a2f]' : ''} />
          </button>
          <Link
            to={`/product/${encodeURIComponent(product.slug)}`}
            aria-label={`View details for ${product.name}`}
            title="View fragrance"
            className="flex h-10 w-10 items-center justify-center bg-white text-ink shadow-sm transition hover:bg-cream"
          >
            <Eye size={17} />
          </Link>
        </div>
        {product.stock <= 0 && (
          <div className="absolute inset-x-0 bottom-0 bg-obsidian/90 py-2 text-center text-xs font-semibold uppercase tracking-[0.2em] text-white">
            Out of Stock
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[10.5px] font-semibold uppercase tracking-[0.18em] text-gold">
            {product.scentFamily || product.category}
          </p>
          {product.reviewsCount > 0 && product.rating ? (
            <span className="flex shrink-0 items-center gap-1 text-[11px] text-stone-600">
              <Stars rating={product.rating} size={11} /> {product.rating.toFixed(1)}
            </span>
          ) : (
            <span className="shrink-0 text-[11px] text-stone-400">{product.defaultSize}</span>
          )}
        </div>

        <h3 className="mt-2 font-editorial text-[25px] font-bold leading-[1.15] text-ink">
          <Link to={`/product/${encodeURIComponent(product.slug)}`} className="transition-colors hover:text-gold">
            {product.name}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-stone-500">{product.shortDescription}</p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <div>
            <div className="text-lg font-bold tracking-tight text-ink">{formatNgn(product.priceNgn)}</div>
            <div className="text-[10px] uppercase tracking-wider text-stone-400">{product.defaultSize} · NGN</div>
          </div>
          <button
            type="button"
            disabled={product.stock <= 0 || !product.defaultVariant || product.defaultVariant.stock <= 0}
            onClick={() => addToCart(product.id, product.defaultSize, 1)}
            className="inline-flex items-center gap-2 border border-obsidian bg-obsidian px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-paper transition hover:bg-gold hover:border-gold hover:text-obsidian disabled:cursor-not-allowed disabled:border-stone-200 disabled:bg-stone-100 disabled:text-stone-400"
          >
            <ShoppingBag size={13} />
            {product.stock <= 0 ? 'Sold Out' : 'Add'}
          </button>
        </div>
      </div>
    </article>
  );
};
