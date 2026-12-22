import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2, ChevronRight, Heart, MessageCircle, Minus, Plus, RotateCcw, ShieldCheck, ShoppingBag, Sparkles, Star, Truck,
} from 'lucide-react';
import type { Product, Review } from '../lib/types';
import { apiFetch, formatDateNice, formatNgn } from '../lib/api';
import { Link, navigate, waLink } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';
import { Stars } from '../components/Stars';
import { ProductCard } from '../components/ProductCard';
import { NotFoundPage } from './NotFoundPage';
import { CacBadge } from '../components/CacBadge';
import { trackViewContent } from '../lib/analytics';

const PLACEHOLDER = '/assets/brand/placeholder-1000x1250.svg';

interface ProductReviewsResponse {
  reviews: Review[];
  summary: { count: number; average: number };
}

export const ProductPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { products, addToCart, wishlist, toggleWishlist, config } = useStore();
  const [product, setProduct] = useState<Product | null>(() => products.find((p) => p.slug === slug) || null);
  const [loading, setLoading] = useState(!product);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState('');
  const [mainImgErr, setMainImgErr] = useState(false);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [revForm, setRevForm] = useState({ customerName: '', customerEmail: '', rating: 5, title: '', location: '', body: '' });
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revMessage, setRevMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const loadReviews = useCallback(async (slugParam: string) => {
    setReviewsLoading(true);
    try {
      const r = await apiFetch<ProductReviewsResponse>(`/api/products/${encodeURIComponent(slugParam)}/reviews`);
      setReviews(Array.isArray(r.reviews) ? r.reviews : []);
    } catch (_) {
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setError(null);
    setMainImgErr(false);
    apiFetch<Product>(`/api/products/${encodeURIComponent(slug)}`, { timeoutMs: 25000 })
      .then((p) => {
        if (cancelled) return;
        setProduct(p);
        const defVariant = p.variants.find((v) => v.size === p.defaultSize && v.stock > 0) || p.variants.find((v) => v.stock > 0) || p.defaultVariant || p.variants[0];
        const preSizeRaw = new URLSearchParams(window.location.search).get('size') || '';
        const preVariant = preSizeRaw ? p.variants.find((v) => v.size.toLowerCase() === preSizeRaw.trim().toLowerCase()) : undefined;
        setSelectedSize(preVariant ? preVariant.size : defVariant ? defVariant.size : '');
        setQty(1);
        setActiveImage((p.gallery && p.gallery[0]) || p.imageUrl || PLACEHOLDER);
        loadReviews(p.slug);
      })
      .catch((err: Error & { status?: number }) => {
        if (cancelled) return;
        if (err.status === 404) setNotFound(true);
        else setError(err.message || 'Could not load this fragrance right now.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [slug, loadReviews]);

  useEffect(() => {
    if (product && product.slug === slug) {
      trackViewContent({ id: product.id, name: product.name, category: product.category, priceNgn: selectedVariant?.priceNgn || product.priceNgn });
    }
    // Fire once per product view (not on every size toggle).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, slug]);

  usePageMeta(
    product ? `${product.name} — Ramat Essence Luxe` : 'Fragrance — Ramat Essence Luxe',
    product ? product.shortDescription : 'Discover Ramat Essence Luxe luxury fragrances.'
  );

  const selectedVariant = useMemo(() => {
    if (!product) return null;
    return (
      product.variants.find((v) => v.size === selectedSize) ||
      product.variants.find((v) => v.size === product.defaultSize) ||
      product.variants[0] ||
      product.defaultVariant
    );
  }, [product, selectedSize]);

  const related = useMemo(() => {
    if (!product) return [];
    const sameCat = products.filter((p) => p.id !== product.id && (p.scentFamily === product.scentFamily || p.category === product.category));
    const others = products.filter((p) => p.id !== product.id && !sameCat.some((s) => s.id === p.id));
    return [...sameCat, ...others].slice(0, 4);
  }, [product, products]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1360px] px-5 py-12 sm:px-8 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-2">
          <div className="skeleton-shimmer aspect-[4/5] w-full" />
          <div className="space-y-5 pt-4">
            <div className="skeleton-shimmer h-3 w-40" />
            <div className="skeleton-shimmer h-14 w-3/4" />
            <div className="skeleton-shimmer h-8 w-32" />
            <div className="skeleton-shimmer h-24 w-full" />
            <div className="skeleton-shimmer h-44 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound) return <NotFoundPage title="This Scent Has Sold Out Its Story" message="We could not find a fragrance with that name in our current catalog. It may have been retired or renamed." />;
  if (error || !product) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="font-editorial text-4xl font-bold">Unable to Load Fragrance</h1>
        <p className="mt-3 text-sm text-stone-600">{error || 'Something went wrong loading this item.'}</p>
        <div className="mt-8 flex justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="btn-gold px-6 py-3 text-xs font-bold uppercase tracking-widest">Reload Page</button>
          <Link to="/shop" className="border border-[#ddd2be] px-6 py-3 text-xs font-bold uppercase tracking-widest text-ink">Back to Shop</Link>
        </div>
      </div>
    );
  }

  const images = Array.from(new Set([product.imageUrl, ...(product.gallery || [])].filter(Boolean)));
  const inStock = (selectedVariant?.stock || 0) > 0;
  const saved = wishlist.includes(product.id);
  const notes = product.notes || { top: [], heart: [], base: [] };
  const hasNotes = notes.top.length > 0 || notes.heart.length > 0 || notes.base.length > 0;
  const waMessage = `Hello Ramat Essence Luxe, I am interested in ordering:\n• ${product.name} (${selectedVariant?.size || product.defaultSize}) × ${qty}\nPrice: ${formatNgn(selectedVariant?.priceNgn || product.priceNgn)} each\nPlease confirm availability and delivery.`;

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevSubmitting(true);
    setRevMessage(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/reviews', {
        method: 'POST',
        body: { ...revForm, productId: product.id },
      });
      setRevMessage({ ok: true, text: res.message || 'Thank you! Your review is submitted for moderation.' });
      setRevForm({ customerName: '', customerEmail: '', rating: 5, title: '', location: '', body: '' });
      setReviewFormOpen(false);
    } catch (err) {
      setRevMessage({ ok: false, text: err instanceof Error ? err.message : 'Could not submit review.' });
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-5 py-9 sm:px-8 lg:px-10 lg:py-12">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-gold">Home</Link>
        <ChevronRight size={12} className="text-stone-400" />
        <Link to={`/shop?category=${encodeURIComponent(product.category)}`} className="hover:text-gold">{product.category}</Link>
        <ChevronRight size={12} className="text-stone-400" />
        <span className="text-ink">{product.name}</span>
      </nav>

      <button type="button" onClick={() => { if (window.history.length > 1) window.history.back(); else navigate('/shop'); }} className="mt-5 text-xs font-semibold text-stone-700 hover:text-gold">
        ← Back to Shop
      </button>

      <div className="mt-7 grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
        {/* Image gallery */}
        <div className="lg:col-span-6">
          <div className="relative mx-auto aspect-square w-full max-w-[320px] sm:max-w-[440px] lg:max-w-none overflow-hidden rounded-2xl sm:rounded-3xl border border-[#e9dfca] bg-[#faf7f1] shadow-sm">
            <img
              src={mainImgErr ? PLACEHOLDER : (activeImage || product.imageUrl || PLACEHOLDER)}
              alt={product.name}
              onError={() => setMainImgErr(true)}
              className="h-full w-full object-cover"
            />
            {(product.badge || product.bestseller) && (
              <span className="absolute top-4 left-4 rounded-full border border-[#e6dcc8] bg-white/95 px-3 py-1.5 text-xs font-semibold tracking-wide text-gold shadow-sm">
                {product.badge || 'Bestseller'}
              </span>
            )}
          </div>
          {images.length > 1 && (
            <div className="mt-4 grid grid-cols-5 gap-3">
              {images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => { setActiveImage(img); setMainImgErr(false); }}
                  className={`aspect-square overflow-hidden border-2 rounded-lg transition ${activeImage === img ? 'border-gold' : 'border-transparent opacity-75 hover:opacity-100'}`}
                >
                  <img src={img} alt={`${product.name} view ${i + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info column */}
        <div className="lg:col-span-6">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold">
            {product.concentration && product.concentration.trim().toLowerCase() !== product.category.trim().toLowerCase() ? `${product.category} · ${product.concentration}` : `${product.category} · ${product.scentFamily}`}
          </p>
          <h1 className="mt-3 font-editorial text-[34px] leading-[1.1] font-bold text-ink break-words sm:text-[52px]">
            {product.name}
          </h1>
          <p className="mt-3 text-sm text-stone-500">
            {[product.inspiredBy && product.inspiredBy, product.scentFamily, product.gender === 'Unisex' ? '' : `For ${product.gender === 'Men' ? 'Him' : 'Her'}`, product.longevityHours ? `Lasts ${product.longevityHours}` : '']
              .filter(Boolean)
              .join(' · ')}
          </p>

          <div className="mt-4 flex items-center gap-2 text-xs">
            {product.reviewsCount > 0 && product.rating ? (
              <>
                <Stars rating={product.rating} size={16} />
                <a href="#reviews" className="font-semibold text-ink underline-offset-4 hover:underline">{product.rating.toFixed(1)} ({product.reviewsCount} {product.reviewsCount === 1 ? 'review' : 'reviews'})</a>
              </>
            ) : (
              <a href="#reviews" className="font-medium text-gold underline-offset-4 hover:underline">Be the first to review {product.name}</a>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-y border-sand py-6">
            <div>
              <div className="text-4xl font-bold tracking-tight text-ink">{formatNgn(selectedVariant?.priceNgn || product.priceNgn)}</div>
              <p className="mt-1 text-[11px] uppercase tracking-wider text-stone-400">Priced in Nigerian Naira (₦) · Taxes included</p>
            </div>
            <div className="text-right text-xs font-medium">
              {inStock ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700"><CheckCircle2 size={14} /> {selectedVariant?.stock} in stock · Ready to order</span>
              ) : (
                <span className="text-red-600">Out of stock in {selectedVariant?.size}</span>
              )}
            </div>
          </div>

          <p className="mt-6 text-sm leading-[1.85] text-stone-700 sm:text-base">
            {product.description || product.shortDescription}
          </p>

          {hasNotes && (
            <div className="mt-7 border border-sand bg-cream p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-2xl font-bold text-ink">Olfactory Architecture</h2>
                <Sparkles size={18} className="text-gold" />
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[
                  { label: 'TOP NOTES', items: notes.top },
                  { label: 'HEART NOTES', items: notes.heart },
                  { label: 'BASE NOTES', items: notes.base },
                ].map((group) => (
                  <div key={group.label} className="sm:pr-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gold">{group.label}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-stone-700 sm:text-sm">
                      {group.items.length ? group.items.join(' · ') : '—'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Variants */}
          <div className="mt-8">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-ink">{product.variants.length > 1 ? 'Choose Your Scent / Size' : 'Bottle Size'}</p>
              <span className="text-xs font-medium text-stone-500">{selectedVariant?.size}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {product.variants.map((v) => {
                const active = selectedVariant?.size === v.size;
                const soldOut = v.stock <= 0;
                return (
                  <button
                    key={v.size}
                    type="button"
                    onClick={() => { setSelectedSize(v.size); setQty(1); }}
                    disabled={soldOut}
                    className={`flex flex-col items-start border px-4 py-3 text-left transition ${
                      active
                        ? 'border-ink bg-ink text-white shadow-sm'
                        : soldOut
                          ? 'cursor-not-allowed border-sand bg-stone-50 text-stone-300'
                          : 'border-[#dfd5c3] bg-paper text-ink hover:border-gold'
                    }`}
                  >
                    <span className="text-xs font-bold">{v.size}</span>
                    <span className={`mt-0.5 text-[11px] ${active ? 'text-white/85' : soldOut ? 'text-stone-300' : 'text-stone-500'}`}>
                      {soldOut ? 'Sold out' : formatNgn(v.priceNgn)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & CTAs */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <div className="flex h-[52px] items-center justify-between border border-[#dfd5c3] bg-white px-1 sm:w-36">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" className="flex h-10 w-10 items-center justify-center text-ink hover:bg-cream">
                <Minus size={14} />
              </button>
              <span className="text-sm font-bold">{qty}</span>
              <button type="button" disabled={!inStock || qty >= (selectedVariant?.stock || 1)} onClick={() => setQty((q) => Math.min(selectedVariant?.stock || 1, q + 1))} aria-label="Increase quantity" className="flex h-10 w-10 items-center justify-center text-ink hover:bg-cream disabled:opacity-30">
                <Plus size={14} />
              </button>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => addToCart(product.id, selectedVariant?.size || product.defaultSize, qty)}
              className="btn-gold flex h-[52px] flex-1 items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.16em]"
            >
              <ShoppingBag size={16} /> {inStock ? 'Add to Bag' : 'Out of Stock'}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`flex h-[52px] w-full items-center justify-center border transition sm:w-[52px] ${saved ? 'border-gold bg-cream text-gold' : 'border-[#dfd5c3] bg-paper text-ink hover:border-gold'}`}
            >
              <Heart size={18} className={saved ? 'fill-gold' : ''} />
            </button>
          </div>

          {product.stock > 0 && config.integrations?.whatsappEnabled !== false && config.contact.whatsappDigits && (
            <a
              href={waLink(config.contact.whatsappDigits, waMessage)}
              target="_blank"
              rel="noreferrer"
              className="mt-3 flex h-[48px] w-full items-center justify-center gap-2 border border-emerald-700 bg-emerald-50 text-xs font-bold uppercase tracking-wider text-emerald-800 transition hover:bg-emerald-100"
            >
              <MessageCircle size={16} /> Enquire / Order This Scent on WhatsApp
            </a>
          )}

          {/* Delivery fees & usual delivery times visible BEFORE checkout */}
          <div className="mt-6 rounded-2xl border border-[#e8dfcd] bg-[#faf7f1] p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Truck size={17} className="shrink-0 text-gold" />
              <h2 className="font-editorial text-xl font-bold text-ink">Delivery Fees &amp; Usual Times</h2>
            </div>
            {config.delivery?.zones && config.delivery.zones.length > 0 ? (
              <ul className="mt-3 divide-y divide-[#e8decb]">
                {config.delivery.zones.map((z) => (
                  <li key={z.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{z.name}</p>
                      {z.eta ? <p className="mt-0.5 text-[11px] text-stone-600">Usually {z.eta}</p> : null}
                    </div>
                    <span className="shrink-0 font-bold text-ink">{formatNgn(z.feeNgn)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-stone-600">Delivery fee is confirmed by destination zone.</p>
            )}
            {config.delivery?.freeShippingThresholdNgn > 0 && (
              <p className="mt-2.5 text-xs font-semibold text-emerald-800">
                Free delivery on orders from {formatNgn(config.delivery.freeShippingThresholdNgn)}.
              </p>
            )}
            <p className="mt-1.5 text-[11px] leading-relaxed text-stone-500">
              Fees and delivery times are shown before checkout and in your shopping bag.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 border-t border-sand pt-6 text-xs text-stone-600 sm:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <Truck size={16} className="mt-0.5 shrink-0 text-gold" />
              <span>Delivery to states across Nigeria — fees &amp; usual times above.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-gold" />
              <span>Guest checkout · Bank transfer, Paystack (when enabled) or WhatsApp.</span>
            </div>
            <div className="pt-1 sm:col-span-3"><CacBadge compact tone="cream" /></div>
            <div className="flex items-start gap-2.5">
              <RotateCcw size={16} className="mt-0.5 shrink-0 text-gold" />
              <span><Link to="/delivery-returns" className="underline underline-offset-2 hover:text-gold">View delivery &amp; return policy</Link></span>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews section */}
      <section id="reviews" className="mt-20 border-t border-sand pt-12 scroll-mt-28">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">Real Customer Feedback</p>
            <h2 className="mt-2 font-editorial text-4xl font-bold text-ink">Reviews for {product.name}</h2>
          </div>
          <button type="button" onClick={() => setReviewFormOpen((v) => !v)} className="btn-obsidian px-6 py-3 text-xs font-bold uppercase tracking-widest">
            {reviewFormOpen ? 'Close Review Form' : 'Write a Review'}
          </button>
        </div>

        {revMessage && (
          <div className={`mt-6 border px-5 py-4 text-sm ${revMessage.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-800'}`}>
            {revMessage.text}
          </div>
        )}

        {reviewFormOpen && (
          <form onSubmit={submitReview} className="mt-6 border border-sand bg-cream p-6 sm:p-8">
            <p className="text-xs text-stone-600">Every review is moderated for quality. Only verified buyers of this item receive a Verified Purchase badge — no fake ratings are ever added.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-ink">
                Your Name *
                <input required value={revForm.customerName} onChange={(e) => setRevForm({ ...revForm, customerName: e.target.value })} className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-gold" />
              </label>
              <label className="block text-xs font-semibold text-ink">
                Email (private — used only for verification) *
                <input required type="email" value={revForm.customerEmail} onChange={(e) => setRevForm({ ...revForm, customerEmail: e.target.value })} className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-gold" />
              </label>
              <label className="block text-xs font-semibold text-ink">
                Rating *
                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setRevForm({ ...revForm, rating: n })} aria-label={`${n} star${n > 1 ? 's' : ''}`} className="p-1">
                      <Star size={24} className={revForm.rating >= n ? 'fill-amber text-amber' : 'text-stone-300'} />
                    </button>
                  ))}
                </div>
              </label>
              <label className="block text-xs font-semibold text-ink">
                City / Location (optional)
                <input value={revForm.location} onChange={(e) => setRevForm({ ...revForm, location: e.target.value })} placeholder="e.g. Abuja" className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-gold" />
              </label>
            </div>
            <label className="mt-4 block text-xs font-semibold text-ink">
              Review Headline (optional)
              <input value={revForm.title} onChange={(e) => setRevForm({ ...revForm, title: e.target.value })} className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-gold" />
            </label>
            <label className="mt-4 block text-xs font-semibold text-ink">
              Your Review *
              <textarea required rows={4} value={revForm.body} onChange={(e) => setRevForm({ ...revForm, body: e.target.value })} placeholder="Share how it smells, how long it lasts and how it wears..." className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-gold" />
            </label>
            <button type="submit" disabled={revSubmitting} className="btn-gold mt-5 px-8 py-3.5 text-xs font-bold uppercase tracking-widest">
              {revSubmitting ? 'Submitting…' : 'Submit Review'}
            </button>
          </form>
        )}

        <div className="mt-8">
          {reviewsLoading ? (
            <p className="text-sm text-stone-500">Loading customer reviews…</p>
          ) : reviews.length === 0 ? (
            <div className="border border-sand bg-paper p-10 text-center">
              <p className="font-editorial text-2xl font-semibold text-ink">No reviews yet for this fragrance</p>
              <p className="mt-2 text-sm text-stone-500">Have you tried it? Share your honest experience to help fellow fragrance lovers.</p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {reviews.map((r) => (
                <article key={r.id} className="flex flex-col border border-sand bg-cream/60 p-6">
                  <div className="flex items-center justify-between">
                    <Stars rating={r.rating} size={15} />
                    <span className="text-[11px] text-stone-400">{formatDateNice(r.createdAt)}</span>
                  </div>
                  {r.title && <h3 className="mt-3 font-editorial text-xl font-bold text-ink">{r.title}</h3>}
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-stone-700">{r.body}</p>
                  <div className="mt-auto pt-5">
                    <p className="text-xs font-bold text-ink">{r.customerName}{r.location ? ` · ${r.location}` : ''}</p>
                    {r.verifiedPurchase && (
                      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700"><CheckCircle2 size={12} /> Verified Purchase</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Related products */}
      {related.length > 0 && (
        <section className="mt-20 border-t border-sand pt-12">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="font-editorial text-4xl font-bold text-ink">You May Also Love</h2>
            <Link to="/shop" className="text-xs font-bold uppercase tracking-widest text-ink hover:text-gold">Shop All →</Link>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
};

