import React, { useEffect, useState } from 'react';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Product } from '../lib/types';
import { formatNgn } from '../lib/api';
import { Link } from '../lib/router';
import { useStore } from '../lib/store';
import { Stars } from './Stars';

const PLACEHOLDER = '/assets/brand/placeholder-1000x1250.svg';

export const ProductCard: React.FC<{ product: Product; compact?: boolean }> = ({ product }) => {
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const [imgSrc, setImgSrc] = useState(product.imageUrl || PLACEHOLDER);
  useEffect(() => {
    setImgSrc(product.imageUrl || PLACEHOLDER);
  }, [product.imageUrl]);

  const saved = wishlist.includes(product.id);
  const label = product.badge || (product.bestseller ? 'Bestseller' : product.newArrival ? 'New Arrival' : product.featured ? 'Featured' : '');
  const sizeTag = product.defaultSize || (product.sizeMl ? `${product.sizeMl}ml` : '');

  return (
    <motion.article
      layout
      whileHover={{ y: -3 }}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-30px' }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1], layout: { duration: 0.28 } }}
      className="group flex flex-col overflow-hidden rounded-xl sm:rounded-2xl border border-[#ebe3d2] bg-white transition duration-300 hover:-translate-y-0.5 hover:border-gold/50 hover:shadow-[0_18px_38px_-22px_rgba(45,34,16,0.25)]"
    >
      <div className="relative aspect-[5/4] sm:aspect-[4/5] overflow-hidden bg-[#f7f4ee]">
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
          <span className="pointer-events-none absolute top-2.5 left-2.5 max-w-[72%] truncate rounded-full border border-[#e6dcc8] bg-white/95 px-2.5 py-1 text-[9.5px] font-semibold tracking-wide text-gold shadow-sm sm:top-3 sm:left-3 sm:text-[11px]">
            {label}
          </span>
        )}
        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5 sm:top-3 sm:right-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={() => toggleWishlist(product.id)}
            aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
            title={saved ? 'Saved to wishlist' : 'Save to wishlist'}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-ink shadow-md transition hover:scale-105 hover:text-gold sm:h-9 sm:w-9"
          >
            <Heart size={15} className={saved ? 'fill-[#b98a2f] text-[#b98a2f]' : ''} />
          </motion.button>
          <Link
            to={`/product/${encodeURIComponent(product.slug)}`}
            aria-label={`View details for ${product.name}`}
            title="View fragrance"
            className="hidden h-9 w-9 items-center justify-center rounded-full bg-white/95 text-ink shadow-md transition hover:scale-105 hover:text-gold sm:flex"
          >
            <Eye size={15} />
          </Link>
        </div>
        {product.stock <= 0 && (
          <div className="absolute inset-x-0 bottom-0 bg-[#2b241a]/90 py-1.5 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-white">
            Sold Out
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-2.5 sm:p-4">
        <p className="truncate text-[9.5px] font-bold uppercase tracking-[0.16em] text-gold sm:text-[10.5px]">
          {product.category || product.scentFamily}
        </p>

        <h3 className="mt-1.5 font-editorial text-[15.5px] font-bold leading-[1.15] text-ink sm:text-[23px]">
          <Link to={`/product/${encodeURIComponent(product.slug)}`} className="line-clamp-2 transition-colors hover:text-gold">
            {product.name}
          </Link>
        </h3>

        <p className="mt-2 hidden text-xs leading-relaxed text-stone-500 line-clamp-2 sm:block">{product.shortDescription}</p>

        <div className="mt-auto pt-3 sm:pt-4">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="max-w-full truncate rounded-md bg-cream px-2 py-0.5 text-[10px] font-semibold text-stone-600 ring-1 ring-[#efe5d0]">{sizeTag}</span>
            {product.reviewsCount > 0 && product.rating ? (
              <span className="flex shrink-0 items-center gap-1 text-[10px] text-stone-600">
                <Stars rating={product.rating} size={10} /> {product.rating.toFixed(1)}
              </span>
            ) : null}
          </div>

          <div className="mt-2.5 text-[16px] font-extrabold tracking-tight text-ink sm:text-xl">{formatNgn(product.priceNgn)}</div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={product.stock <= 0 || !product.defaultVariant || product.defaultVariant.stock <= 0}
            onClick={() => addToCart(product.id, product.defaultSize, 1)}
            aria-label={`Add ${product.name} to cart`}
            className="btn-obsidian mt-2 flex w-full items-center justify-center gap-1.5 rounded-full px-2 py-2 text-[11px] font-semibold sm:py-2.5 sm:text-xs"
          >
            <ShoppingBag size={12} className="shrink-0 sm:h-3.5 sm:w-3.5" />
            <span>{product.stock <= 0 ? 'Sold out' : 'Add to cart'}</span>
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
};
