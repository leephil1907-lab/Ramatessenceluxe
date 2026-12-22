import React, { useEffect, useMemo, useState } from 'react';
import { Heart, Search, SlidersHorizontal, X } from 'lucide-react';
import { Link, useRouteLocation } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Skeletons';

function readFiltersFromSearch(search: string) {
  const sp = new URLSearchParams(search);
  return {
    category: sp.get('category') || 'All',
    family: sp.get('family') || 'All',
    gender: sp.get('gender') || 'All',
    search: sp.get('search') || sp.get('q') || '',
    saved: sp.get('saved') === '1',
    sort: sp.get('sort') || 'featured',
  };
}

export const ShopPage: React.FC = () => {
  const { products, productsLoading, productsError, refreshProducts, wishlist } = useStore();
  const loc = useRouteLocation();
  const initial = readFiltersFromSearch(loc.search);

  const [category, setCategory] = useState(initial.category);
  const [family, setFamily] = useState(initial.family);
  const [gender, setGender] = useState(initial.gender);
  const [search, setSearch] = useState(initial.search);
  const [savedOnly, setSavedOnly] = useState(initial.saved);
  const [sort, setSort] = useState(initial.sort);

  usePageMeta('Shop Luxury Fragrances & Perfume Oils — Ramat Essence Luxe', 'Browse Ramat Essence Luxe eau de parfums, concentrated perfume oils and discovery gift sets — priced in Naira with nationwide delivery.');

  // Sync filters when user clicks category links while already on /shop (URL search string changes).
  useEffect(() => {
    const f = readFiltersFromSearch(loc.search);
    setCategory(f.category);
    setFamily(f.family);
    setGender(f.gender);
    setSearch(f.search);
    setSavedOnly(f.saved);
    setSort(f.sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.search]);

  // Keep URL shareable without re-triggering router navigation.
  useEffect(() => {
    const sp = new URLSearchParams();
    if (category !== 'All') sp.set('category', category);
    if (family !== 'All') sp.set('family', family);
    if (gender !== 'All') sp.set('gender', gender);
    if (search.trim()) sp.set('search', search.trim());
    if (savedOnly) sp.set('saved', '1');
    if (sort !== 'featured') sp.set('sort', sort);
    const qs = sp.toString();
    window.history.replaceState({}, '', qs ? `/shop?${qs}` : '/shop');
  }, [category, family, gender, search, savedOnly, sort]);

  const categories = useMemo(() => {
    const preferred = ['Eau de Parfum', 'Perfume Oils', 'Discovery Sets'];
    const present = new Set(products.map((p) => p.category).filter(Boolean));
    const ordered = preferred.filter((c) => present.has(c));
    for (const c of Array.from(present)) if (!ordered.includes(c)) ordered.push(c);
    return ['All', ...ordered];
  }, [products]);

  const families = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.scentFamily).filter(Boolean))).sort();
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out = products.filter((p) => {
      if (savedOnly && !wishlist.includes(p.id)) return false;
      if (category !== 'All' && p.category !== category) return false;
      if (family !== 'All' && p.scentFamily !== family) return false;
      if (gender !== 'All' && p.gender !== gender) return false;
      if (q) {
        const hay = `${p.name} ${p.shortDescription} ${p.category} ${p.scentFamily} ${p.inspiredBy} ${p.sku} ${p.gender} ${p.notes.top.join(' ')} ${p.notes.heart.join(' ')} ${p.notes.base.join(' ')}`.toLowerCase();
        if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
      }
      return true;
    });

    return [...out].sort((a, b) => {
      if (sort === 'price-asc') return a.priceNgn - b.priceNgn;
      if (sort === 'price-desc') return b.priceNgn - a.priceNgn;
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'bestsellers') return Number(b.bestseller) - Number(a.bestseller) || b.stock - a.stock;
      // featured default
      return Number(b.featured) - Number(a.featured) || Number(b.bestseller) - Number(a.bestseller);
    });
  }, [products, category, family, gender, search, savedOnly, sort, wishlist]);

  const resetAll = () => {
    setCategory('All');
    setFamily('All');
    setGender('All');
    setSearch('');
    setSavedOnly(false);
    setSort('featured');
  };

  return (
    <div className="bg-gradient-to-b from-[#fffaf0] via-white to-white pb-16">
      <div className="mx-auto max-w-[1360px] px-4 pt-6 sm:px-8 sm:pt-10 lg:px-10">
      <div className="text-xs text-stone-500">
        <Link to="/" className="hover:text-gold">Home</Link>
        <span className="mx-2 text-stone-300">/</span>
        <span className="text-ink">Shop Collection</span>
      </div>

      <div className="mt-5 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-gold">
            {savedOnly ? 'YOUR SAVED SCENTS' : 'RAMAT ESSENCE LUXE COLLECTION'} · {productsLoading ? '...' : `${filtered.length} ${filtered.length === 1 ? 'Item' : 'Items'}`}
          </p>
          <h1 className="mt-2 font-editorial text-[42px] font-bold leading-[1.05] tracking-tight text-ink sm:text-[58px]">
            {savedOnly ? 'Your Wishlist' : 'Smell Like Luxury'}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-600">
            {savedOnly
              ? 'Scents you have bookmarked, ready to explore and order whenever you are.'
              : 'Single signature bottles, concentrated pure perfume oils and curated discovery sets — clear ml sizes, honest Naira prices and delivery nationwide.'}
          </p>
        </div>

        <div className="relative w-full lg:w-[360px]">
          <Search size={17} className="absolute top-1/2 left-4 -translate-y-1/2 text-gold" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search oud, vanilla, oil, gift set..."
            aria-label="Search fragrances"
            className="w-full rounded-full border border-[#e7d5ac] bg-white py-3.5 pr-10 pl-11 text-sm text-ink shadow-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-amber/20"
          />
          {search && (
            <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="absolute top-1/2 right-3 -translate-y-1/2 text-stone-400 hover:text-ink">
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Category tabs + secondary filters */}
      <div className="mt-7 flex flex-col gap-4 rounded-2xl border border-[#f0e5ce] bg-white p-3.5 shadow-sm sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Product categories">
          {categories.map((cat) => {
            const active = category === cat && !savedOnly;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => { setCategory(cat); setSavedOnly(false); }}
                className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'bg-[#f7bf17] text-ink shadow-sm'
                    : 'bg-cream text-stone-600 hover:bg-[#fff2c9] hover:text-ink'
                }`}
              >
                {cat}
              </button>
            );
          })}
          {wishlist.length > 0 && (
            <button
              type="button"
              onClick={() => { setSavedOnly(true); setCategory('All'); }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${savedOnly ? 'bg-amber text-ink' : 'bg-cream text-stone-600 hover:text-ink'}`}
            >
              <Heart size={13} className={savedOnly ? 'fill-ink text-ink' : ''} /> Saved ({wishlist.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="hidden items-center gap-1 text-xs text-stone-500 sm:flex">
            <SlidersHorizontal size={14} />
          </div>
          <select
            value={family}
            onChange={(e) => setFamily(e.target.value)}
            aria-label="Filter by scent family"
            className="max-w-[48%] shrink-0 rounded-full border border-[#e8d6ad] bg-[#fffdf7] px-2.5 py-2 text-[11px] font-semibold text-ink outline-none focus:border-gold sm:max-w-none sm:px-3.5 sm:py-2.5 sm:text-xs"
          >
            <option value="All">All Scent Families</option>
            {families.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>

          <select
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            aria-label="Filter by gender"
            className="max-w-[48%] shrink-0 rounded-full border border-[#e8d6ad] bg-[#fffdf7] px-2.5 py-2 text-[11px] font-semibold text-ink outline-none focus:border-gold sm:max-w-none sm:px-3.5 sm:py-2.5 sm:text-xs"
          >
            <option value="All">All Styles</option>
            <option value="Women">For Her</option>
            <option value="Men">For Him</option>
            <option value="Unisex">Unisex</option>
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
            className="max-w-[48%] shrink-0 rounded-full border border-[#e8d6ad] bg-[#fffdf7] px-2.5 py-2 text-[11px] font-semibold text-ink outline-none focus:border-gold sm:max-w-none sm:px-3.5 sm:py-2.5 sm:text-xs"
          >
            <option value="featured">Sort: Featured</option>
            <option value="bestsellers">Sort: Bestsellers</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name">Name: A to Z</option>
          </select>
        </div>
      </div>

      <div className="mt-7">
        {productsLoading ? (
          <ProductGridSkeleton count={8} cols="grid-cols-2 lg:grid-cols-4" />
        ) : productsError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-8 py-12 text-center">
            <h2 className="font-editorial text-3xl font-bold text-red-900">Unable to load the collection</h2>
            <p className="mt-2 text-sm text-red-800">{productsError}</p>
            <p className="mt-1 text-xs text-red-700/80">Prices and availability come live from our store database — please retry in a moment.</p>
            <button type="button" onClick={() => refreshProducts()} className="btn-gold mt-6 rounded-full px-7 py-3 text-xs font-bold uppercase tracking-wider">
              Try Again
            </button>
          </div>
        ) : filtered.length > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-9 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-[#ecd8a6] bg-cream px-6 py-16 text-center">
            <h2 className="font-editorial text-3xl font-bold text-ink">
              {savedOnly ? 'Your wishlist is still empty' : 'No fragrances match those filters'}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-stone-600">
              {savedOnly
                ? 'Tap the heart icon on any fragrance to save it here for later.'
                : products.length === 0 ? 'Our catalog is currently being updated.' : 'Try a different search word or reset your filters to explore our full range.'}
            </p>
            {products.length > 0 && (
              <button type="button" onClick={resetAll} className="btn-gold mt-6 rounded-full px-7 py-3 text-xs font-bold uppercase tracking-widest">
                {savedOnly ? 'Browse All Fragrances' : 'Clear All Filters'}
              </button>
            )}
          </div>
        )}
      </div>
      </div>
    </div>
  );
};
