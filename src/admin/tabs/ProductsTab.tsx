import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Edit3, ExternalLink, ImagePlus, Loader2, Plus, RefreshCw, Search, Star, Trash2, Upload, X } from 'lucide-react';
import type { Product } from '../../lib/types';
import { adminFetch, money, readFileAsDataUrl } from '../adminApi';
import { inputCls, labelCls, Modal, StatusBadge, Toggle } from '../components/Modal';
import type { NavigateOptions } from './OverviewTab';

interface VariantForm {
  size: string;
  priceNgn: string;
  stock: string;
}

interface ProductForm {
  id: string | null;
  name: string;
  sku: string;
  slug: string;
  brand: string;
  inspiredBy: string;
  category: string;
  scentFamily: string;
  gender: string;
  concentration: string;
  longevityHours: string;
  badge: string;
  shortDescription: string;
  description: string;
  topNotes: string;
  heartNotes: string;
  baseNotes: string;
  imageUrl: string;
  gallery: string[];
  active: boolean;
  featured: boolean;
  bestseller: boolean;
  newArrival: boolean;
  sortOrder: string;
  defaultSize: string;
  variants: VariantForm[];
}

function blankForm(nextSku: string): ProductForm {
  return {
    id: null,
    name: '',
    sku: nextSku,
    slug: '',
    brand: 'Ramat Essence Luxe',
    inspiredBy: '',
    category: 'Eau de Parfum',
    scentFamily: 'Amber & Gourmand',
    gender: 'Unisex',
    concentration: 'Extrait de Parfum',
    longevityHours: '',
    badge: '',
    shortDescription: '',
    description: '',
    topNotes: '',
    heartNotes: '',
    baseNotes: '',
    imageUrl: '',
    gallery: [],
    active: true,
    featured: false,
    bestseller: false,
    newArrival: true,
    sortOrder: '0',
    defaultSize: '',
    variants: [
      { size: '50ml', priceNgn: '', stock: '10' },
    ],
  };
}

function formFromProduct(p: Product): ProductForm {
  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    slug: p.slug,
    brand: p.brand || 'Ramat Essence Luxe',
    inspiredBy: p.inspiredBy || '',
    category: p.category || '',
    scentFamily: p.scentFamily || '',
    gender: p.gender || 'Unisex',
    concentration: p.concentration || '',
    longevityHours: p.longevityHours || '',
    badge: p.badge || '',
    shortDescription: p.shortDescription || '',
    description: p.description || '',
    topNotes: (p.notes?.top || []).join(', '),
    heartNotes: (p.notes?.heart || []).join(', '),
    baseNotes: (p.notes?.base || []).join(', '),
    imageUrl: p.imageUrl || '',
    gallery: Array.from(new Set([p.imageUrl, ...(p.gallery || [])].filter(Boolean))),
    active: Boolean(p.active),
    featured: Boolean(p.featured),
    bestseller: Boolean(p.bestseller),
    newArrival: Boolean(p.newArrival),
    sortOrder: String(p.sortOrder ?? (p as unknown as { sortOrder?: number }).sortOrder ?? 0),
    defaultSize: p.defaultSize || (p.variants[0]?.size || ''),
    variants: p.variants.map((v) => ({ size: v.size, priceNgn: String(v.priceNgn), stock: String(v.stock) })),
  };
}

export const ProductsTab: React.FC<{ focus: NavigateOptions | null; onClearFocus: () => void }> = ({ focus, onClearFocus }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<ProductForm>(() => blankForm(''));
  const [saving, setSaving] = useState(false);
  const [editorErr, setEditorErr] = useState('');
  const [galleryUrlInput, setGalleryUrlInput] = useState('');

  const [uploadingTarget, setUploadingTarget] = useState<'main' | 'gallery' | null>(null);
  const mainFileRef = useRef<HTMLInputElement>(null);
  const galleryFileRef = useRef<HTMLInputElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await adminFetch<{ products: Product[] }>('/api/admin/products');
      setProducts(res.products || []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load products.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadProducts(); }, []);

  useEffect(() => {
    if (!focus || loading) return;
    if (focus.newProduct) {
      openNewProduct();
      onClearFocus();
    } else if (focus.openProductId) {
      const p = products.find((x) => x.id === focus.openProductId);
      if (p) { openEdit(p); onClearFocus(); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, loading, products]);

  const flashNotice = (text: string) => {
    setNotice(text);
    setTimeout(() => setNotice(''), 4500);
  };

  const existingCategories = useMemo(() => Array.from(new Set(products.map((p) => p.category).filter(Boolean))).sort(), [products]);
  const existingFamilies = useMemo(() => Array.from(new Set(products.map((p) => p.scentFamily).filter(Boolean))).sort(), [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (visibilityFilter === 'active' && !p.active) return false;
      if (visibilityFilter === 'inactive' && p.active) return false;
      if (q && !`${p.name} ${p.sku} ${p.category} ${p.scentFamily} ${p.inspiredBy}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, search, visibilityFilter]);

  const openNewProduct = () => {
    const nextSku = `REL-NEW-${String(products.length + 1).padStart(3, '0')}-${Math.floor(Math.random() * 900 + 100)}`;
    setForm(blankForm(nextSku));
    setGalleryUrlInput('');
    setEditorErr('');
    setEditorOpen(true);
  };

  const openEdit = (p: Product) => {
    setForm(formFromProduct(p));
    setGalleryUrlInput('');
    setEditorErr('');
    setEditorOpen(true);
  };

  const handleUploadPhoto = async (file: File | undefined, target: 'main' | 'gallery') => {
    if (!file) return;
    setEditorErr('');
    if (file.size > 4.5 * 1024 * 1024) {
      setEditorErr('Please choose an image smaller than 4.5 MB.');
      return;
    }
    setUploadingTarget(target);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await adminFetch<{ url: string }>('/api/admin/media', {
        method: 'POST',
        body: { data: dataUrl, filename: file.name },
      });
      setForm((prev) => {
        const nextGallery = prev.gallery.includes(res.url) ? prev.gallery : [...prev.gallery, res.url];
        if (target === 'main') {
          return { ...prev, imageUrl: res.url, gallery: nextGallery.includes(res.url) ? nextGallery : [res.url, ...prev.gallery] };
        }
        return { ...prev, gallery: nextGallery, imageUrl: prev.imageUrl || res.url };
      });
      flashNotice('Photo uploaded and optimised. Click Save Product to apply.');
    } catch (e) {
      setEditorErr(e instanceof Error ? e.message : 'Photo upload failed. Please try a JPG, PNG or WebP image.');
    } finally {
      setUploadingTarget(null);
      if (mainFileRef.current) mainFileRef.current.value = '';
      if (galleryFileRef.current) galleryFileRef.current.value = '';
    }
  };

  const addGalleryUrl = () => {
    const u = galleryUrlInput.trim();
    if (!u) return;
    if (!u.startsWith('/media/') && !u.startsWith('/assets/') && !u.startsWith('https://')) {
      setEditorErr('Gallery image links must start with https:// (or be an uploaded /media/ image).');
      return;
    }
    setForm((prev) => ({
      ...prev,
      gallery: prev.gallery.includes(u) ? prev.gallery : [...prev.gallery, u],
      imageUrl: prev.imageUrl || u,
    }));
    setGalleryUrlInput('');
  };

  const setVariant = (idx: number, field: keyof VariantForm, val: string) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => (i === idx ? { ...v, [field]: val } : v)),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditorErr('');
    const activeRows = form.variants.filter((v) => v.size.trim() || v.priceNgn.trim());
    const cleanVariants = activeRows.map((v) => ({
      size: v.size.trim(),
      priceNgn: Math.round(Number(v.priceNgn)),
      stock: Math.max(0, Math.round(Number(v.stock || 0))),
    }));
    if (!cleanVariants.length || cleanVariants.some((v) => !v.size || !(Number(v.priceNgn) >= 1))) {
      setEditorErr('Please enter a size label and a selling price of at least ₦1 for every size (or use the trash icon to remove unused rows).');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim().toUpperCase(),
        slug: form.slug.trim() || undefined,
        brand: form.brand.trim() || 'Ramat Essence Luxe',
        inspiredBy: form.inspiredBy.trim(),
        category: form.category.trim() || 'Eau de Parfum',
        scentFamily: form.scentFamily.trim() || 'Amber & Gourmand',
        gender: form.gender,
        concentration: form.concentration.trim(),
        longevityHours: form.longevityHours.trim(),
        badge: form.badge.trim(),
        shortDescription: form.shortDescription.trim(),
        description: form.description.trim(),
        notes: {
          top: form.topNotes.split(',').map((s) => s.trim()).filter(Boolean),
          heart: form.heartNotes.split(',').map((s) => s.trim()).filter(Boolean),
          base: form.baseNotes.split(',').map((s) => s.trim()).filter(Boolean),
        },
        imageUrl: form.imageUrl.trim(),
        gallery: form.gallery,
        active: form.active,
        featured: form.featured,
        bestseller: form.bestseller,
        newArrival: form.newArrival,
        sortOrder: Number(form.sortOrder || 0),
        defaultSize: form.defaultSize || cleanVariants[0]?.size || '',
        variants: cleanVariants,
      };
      const res = form.id
        ? await adminFetch<{ product: Product; products: Product[] }>(`/api/admin/products/${form.id}`, { method: 'PUT', body: payload })
        : await adminFetch<{ product: Product; products: Product[] }>('/api/admin/products', { method: 'POST', body: payload });
      if (res.products) setProducts(res.products);
      else await loadProducts();
      setEditorOpen(false);
      flashNotice(`"${res.product.name}" ${form.id ? 'updated' : 'created'} successfully — live in PostgreSQL.`);
    } catch (e) {
      setEditorErr(e instanceof Error ? e.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p: Product) => {
    try {
      const res = await adminFetch<{ products: Product[] }>(`/api/admin/products/${p.id}`, { method: 'PATCH', body: { active: !p.active } });
      if (res.products) setProducts(res.products);
      flashNotice(`${p.name} is now ${!p.active ? 'live (active)' : 'hidden (inactive)'}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update product visibility.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErr('');
    try {
      const res = await adminFetch<{ products: Product[] }>(`/api/admin/products/${deleteTarget.id}`, { method: 'DELETE' });
      if (res.products) setProducts(res.products);
      else setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      flashNotice(`Deleted "${deleteTarget.name}" from your catalog.`);
      setDeleteTarget(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not delete product.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const defaultVariantRow = form.variants.find((v) => v.size === form.defaultSize && v.size) || form.variants[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-3xl font-bold text-ink">Products &amp; Inventory</h2>
          <p className="text-xs text-stone-500">Create new products, edit every detail, manage sizes/prices/stock, upload photos — saved directly in PostgreSQL.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={loadProducts} className="inline-flex items-center gap-2 border border-[#ddd2be] bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:border-gold">
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" onClick={openNewProduct} className="inline-flex items-center gap-2 bg-[#f7bf17] px-5 py-2.5 text-xs font-bold text-ink transition hover:bg-[#f0b40c]">
            <Plus size={15} /> Add New Product
          </button>
        </div>
      </div>

      {notice && <div className="flex items-center justify-between border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss"><X size={14} /></button></div>}
      {err && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{err}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3 border border-sand bg-white p-4">
        <div className="relative w-full max-w-sm">
          <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, SKU, category…"
            className="w-full border border-[#e3dac7] py-2.5 pr-3 pl-9 text-xs text-ink outline-none focus:border-gold"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(['all', 'active', 'inactive'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setVisibilityFilter(st)}
              className={`px-3 py-2 font-semibold capitalize transition ${visibilityFilter === st ? 'bg-[#f7bf17] text-ink' : 'bg-cream text-stone-600 hover:bg-sand'}`}
            >
              {st} ({st === 'all' ? products.length : products.filter((p) => st === 'active' ? p.active : !p.active).length})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-sm text-stone-500">Loading catalog from database…</div>
      ) : (
        <div className="border border-sand bg-white">
          {/* Desktop table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-xs">
              <thead className="bg-cream text-[11px] uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-3 py-3">Category / Scent</th>
                  <th className="px-3 py-3">Default Price</th>
                  <th className="px-3 py-3">Variants &amp; Stock</th>
                  <th className="px-3 py-3">Live</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand">
                {filtered.map((p) => (
                  <tr key={p.id} className="align-top transition hover:bg-cream/40">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <img src={p.imageUrl} alt={p.name} className="h-16 w-13 shrink-0 border border-sand bg-cream object-cover" style={{ width: 52 }} />
                        <div className="min-w-0">
                          <p className="font-bold text-ink">{p.name}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-stone-500">SKU: {p.sku}</p>
                          {p.badge && <span className="mt-1 inline-block bg-gold/15 px-1.5 py-0.5 text-[10px] font-semibold text-gold">{p.badge}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-4">
                      <p className="font-semibold text-ink">{p.category}</p>
                      <p className="text-[11px] text-stone-500">{p.scentFamily} · {p.gender}</p>
                    </td>
                    <td className="px-3 py-4">
                      <p className="text-sm font-bold text-ink">{money(p.priceNgn)}</p>
                      <p className="text-[11px] text-stone-500">Size: {p.defaultSize}</p>
                    </td>
                    <td className="px-3 py-4">
                      <p className={`font-bold ${p.stock === 0 ? 'text-red-600' : p.stock < 5 ? 'text-amber-700' : 'text-emerald-700'}`}>{p.stock} total units</p>
                      <p className="mt-1 max-w-[210px] text-[11px] leading-relaxed text-stone-500">
                        {p.variants.map((v) => `${v.size} (${v.stock})`).join(' · ')}
                      </p>
                    </td>
                    <td className="px-3 py-4">
                      <Toggle checked={p.active} onChange={() => toggleActive(p)} label={`Toggle ${p.name} live status`} />
                      <p className="mt-1 text-[10px] text-stone-500">{p.active ? 'Active' : 'Hidden'}</p>
                    </td>
                    <td className="px-3 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => openEdit(p)} className="inline-flex items-center gap-1 border border-sand bg-cream px-3 py-2 text-xs font-bold text-ink hover:border-gold">
                          <Edit3 size={13} /> Edit
                        </button>
                        <a href={`/product/${encodeURIComponent(p.slug)}`} target="_blank" rel="noreferrer" title="View on storefront" className="border border-sand p-2 text-stone-500 hover:text-gold">
                          <ExternalLink size={14} />
                        </a>
                        <button type="button" onClick={() => setDeleteTarget(p)} title="Delete product" className="border border-red-100 bg-red-50 p-2 text-red-600 hover:bg-red-100">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile product cards */}
          <div className="divide-y divide-sand lg:hidden">
            {filtered.map((p) => (
              <div key={p.id} className="flex gap-3 p-4">
                <img src={p.imageUrl} alt={p.name} className="h-24 w-20 shrink-0 border border-sand object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-ink">{p.name}</p>
                    <Toggle checked={p.active} onChange={() => toggleActive(p)} label={`Toggle ${p.name}`} />
                  </div>
                  <p className="text-xs font-bold text-gold">{money(p.priceNgn)} · {p.defaultSize}</p>
                  <p className="mt-1 text-[11px] text-stone-500">{p.category} · Stock {p.stock}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <button type="button" onClick={() => openEdit(p)} className="border border-sand bg-cream px-3 py-1.5 text-xs font-bold text-ink">Edit</button>
                    <button type="button" onClick={() => setDeleteTarget(p)} className="border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">Delete</button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {!filtered.length && (
            <div className="p-12 text-center text-sm text-stone-500">No products match your search.</div>
          )}
        </div>
      )}

      {/* Product editor modal */}
      <Modal
        open={editorOpen}
        onClose={() => !saving && setEditorOpen(false)}
        title={form.id ? `Edit: ${form.name || 'Product'}` : 'Add a New Product'}
        subtitle="All fields save directly to PostgreSQL and reflect immediately on the storefront."
        maxWidth="max-w-5xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-stone-500">Total stock: {form.variants.reduce((s, v) => s + Math.max(0, Number(v.stock || 0)), 0)} units</p>
            <div className="flex gap-2">
              <button type="button" disabled={saving} onClick={() => setEditorOpen(false)} className="border border-[#d9ceb9] bg-white px-5 py-2.5 text-xs font-semibold text-stone-700">
                Cancel
              </button>
              <button type="submit" form="product-editor-form" disabled={saving} className="btn-gold px-6 py-2.5 text-xs font-bold uppercase tracking-wider">
                {saving ? 'Saving to Database…' : (form.id ? 'Save Changes' : 'Create Product')}
              </button>
            </div>
          </div>
        }
      >
        <form id="product-editor-form" onSubmit={handleSave} className="space-y-7">
          {editorErr && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">{editorErr}</div>}

          {/* Basics */}
          <section>
            <h3 className="border-b border-sand pb-2 font-editorial text-xl font-bold text-ink">1. Product Details</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className={`${labelCls} lg:col-span-2`}>
                Product Name *
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} placeholder="e.g. Velvet Oud Intense" />
              </label>
              <label className={labelCls}>
                SKU * (unique)
                <input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })} className={`${inputCls} font-mono`} placeholder="REL-VOI-001" />
              </label>

              <label className={labelCls}>
                Category *
                <input required list="categories-list" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls} placeholder="Pick or type new category" />
                <datalist id="categories-list">
                  {existingCategories.map((c) => <option key={c} value={c} />)}
                </datalist>
              </label>

              <label className={labelCls}>
                Scent Family
                <input list="families-list" value={form.scentFamily} onChange={(e) => setForm({ ...form, scentFamily: e.target.value })} className={inputCls} />
                <datalist id="families-list">
                  {existingFamilies.map((f) => <option key={f} value={f} />)}
                </datalist>
              </label>

              <label className={labelCls}>
                Gender / Style
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className={inputCls}>
                  <option value="Unisex">Unisex</option>
                  <option value="Women">Women (For Her)</option>
                  <option value="Men">Men (For Him)</option>
                </select>
              </label>

              <label className={labelCls}>
                URL Slug (auto if left blank)
                <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="auto-generated-from-name" className={`${inputCls} font-mono text-xs`} />
              </label>

              <label className={labelCls}>
                Concentration (shown on product page)
                <input value={form.concentration} onChange={(e) => setForm({ ...form, concentration: e.target.value })} placeholder="Extrait de Parfum · 50ml" className={inputCls} />
              </label>

              <label className={labelCls}>
                Longevity (e.g. 8–10 hours)
                <input value={form.longevityHours} onChange={(e) => setForm({ ...form, longevityHours: e.target.value })} placeholder="8–10 hours" className={inputCls} />
              </label>

              <label className={`${labelCls} sm:col-span-2`}>
                Edition / Subtitle Label (optional — editable)
                <input value={form.inspiredBy} onChange={(e) => setForm({ ...form, inspiredBy: e.target.value })} placeholder="House Original Edition" className={inputCls} />
                <span className="mt-1 block text-[10px] font-normal text-stone-400">Optional short label (for example "House Signature" or "Pure Perfume Oil") — leave blank for a clean house bottle title.</span>
              </label>

              <label className={`${labelCls} sm:col-span-2 lg:col-span-3`}>
                Short Description (shown on product cards)
                <input value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} maxLength={220} placeholder="One punchy line about the scent…" className={inputCls} />
              </label>
              <label className={`${labelCls} sm:col-span-2 lg:col-span-3`}>
                Full Description (shown on product detail page)
                <textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe the story, mood and character of the fragrance…" className={inputCls} />
              </label>
            </div>
          </section>

          {/* Variants */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand pb-2">
              <h3 className="font-editorial text-xl font-bold text-ink">2. Sizes, Prices (₦) &amp; Stock</h3>
              <button type="button" onClick={() => setForm({ ...form, variants: [...form.variants, { size: '', priceNgn: '', stock: '0' }] })} className="inline-flex items-center gap-1.5 text-xs font-bold text-gold hover:underline">
                <Plus size={14} /> Add Size Variant
              </button>
            </div>
            <p className="mt-2 text-xs text-stone-500">Select the Default radio for the size shown on product cards. Prices are entered in Naira (e.g. type 32000 for ₦32,000).</p>

            <div className="mt-3 space-y-2">
              {form.variants.map((v, idx) => {
                const isDefault = form.defaultSize ? form.defaultSize === v.size : idx === 0;
                return (
                  <div key={idx} className={`flex flex-wrap items-center gap-3 rounded border p-3 ${isDefault ? 'border-gold bg-cream' : 'border-sand bg-white'}`}>
                    <label className="flex w-24 shrink-0 cursor-pointer items-center gap-2 text-xs font-semibold text-stone-700">
                      <input
                        type="radio"
                        name="defaultSizeRadio"
                        checked={isDefault}
                        onChange={() => v.size && setForm({ ...form, defaultSize: v.size })}
                        className="h-4 w-4 accent-gold"
                      />
                      Default
                    </label>
                    <input
                      value={v.size}
                      aria-label={`Variant ${idx + 1} size`}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          defaultSize: prev.defaultSize === v.size ? val : prev.defaultSize,
                          variants: prev.variants.map((row, i) => (i === idx ? { ...row, size: val } : row)),
                        }));
                      }}
                      placeholder="Size (e.g. 50ml)"
                      className="w-32 min-w-[110px] border border-[#dfd5c3] bg-white px-3 py-2 text-xs text-ink outline-none focus:border-gold"
                    />
                    <label className="flex items-center gap-1.5 text-xs text-stone-600">
                      <span>₦</span>
                      <input
                        type="number"
                        min={0}
                        aria-label={`Variant ${idx + 1} price`}
                        value={v.priceNgn}
                        onChange={(e) => setVariant(idx, 'priceNgn', e.target.value)}
                        placeholder="Price"
                        className="w-28 border border-[#dfd5c3] bg-white px-3 py-2 text-xs text-ink outline-none focus:border-gold"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs text-stone-600">
                      <span>Stock:</span>
                      <input
                        type="number"
                        min={0}
                        aria-label={`Variant ${idx + 1} stock`}
                        value={v.stock}
                        onChange={(e) => setVariant(idx, 'stock', e.target.value)}
                        className="w-20 border border-[#dfd5c3] bg-white px-3 py-2 text-xs text-ink outline-none focus:border-gold"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={form.variants.length <= 1}
                      onClick={() => {
                        const next = form.variants.filter((_, i) => i !== idx);
                        setForm({ ...form, variants: next, defaultSize: next.some((x) => x.size === form.defaultSize) ? form.defaultSize : next[0]?.size || '' });
                      }}
                      aria-label={`Remove variant ${idx + 1}`}
                      className="ml-auto p-2 text-stone-400 hover:text-red-600 disabled:opacity-25"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs font-semibold text-gold">
              Storefront default: {defaultVariantRow?.size || 'First size'} — {money(Number(defaultVariantRow?.priceNgn || 0))}
            </p>
          </section>

          {/* Images */}
          <section>
            <h3 className="border-b border-sand pb-2 font-editorial text-xl font-bold text-ink">3. Photos &amp; Gallery</h3>
            <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="relative aspect-[4/5] w-full max-w-[200px] shrink-0 border border-sand bg-cream">
                {form.imageUrl ? (
                  <img src={form.imageUrl} alt="Product main preview" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-4 text-center text-xs text-stone-400">
                    <ImagePlus size={28} className="mb-2 text-stone-300" /> No photo yet
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-3">
                <p className="text-xs font-semibold text-ink">Main Product Photo</p>
                <p className="text-[11px] text-stone-500">Upload a real JPG, PNG or WebP photo from your computer/phone (auto-resized to WebP for fast loading), or paste an image URL.</p>
                <div className="flex flex-wrap gap-2">
                  <input ref={mainFileRef} type="file" accept="image/png,image/jpeg,image/webp,image/jpg" className="hidden" onChange={(e) => handleUploadPhoto(e.target.files?.[0], 'main')} />
                  <button
                    type="button"
                    disabled={uploadingTarget !== null}
                    onClick={() => mainFileRef.current?.click()}
                    className="inline-flex items-center gap-2 bg-[#f7bf17] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#f0b40c]"
                  >
                    {uploadingTarget === 'main' ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    {uploadingTarget === 'main' ? 'Uploading Photo…' : 'Upload Photo from Device'}
                  </button>
                </div>
                <label className={`${labelCls} pt-1`}>
                  Main Image URL
                  <input
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value, gallery: e.target.value ? Array.from(new Set([e.target.value, ...form.gallery.filter((u) => u !== e.target.value)])) : form.gallery })}
                    placeholder="/media/... or https://..."
                    className={`${inputCls} font-mono text-xs`}
                  />
                </label>
              </div>
            </div>

            {/* Gallery */}
            <div className="mt-6 border-t border-sand pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-700">Gallery Photos ({form.gallery.length})</p>
                <input ref={galleryFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadPhoto(e.target.files?.[0], 'gallery')} />
                <button type="button" disabled={uploadingTarget !== null} onClick={() => galleryFileRef.current?.click()} className="inline-flex items-center gap-1.5 border border-sand bg-cream px-3 py-2 text-xs font-bold text-ink hover:border-gold">
                  <ImagePlus size={14} /> {uploadingTarget === 'gallery' ? 'Uploading…' : 'Add Photo to Gallery'}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-3">
                {form.gallery.map((url, i) => (
                  <div key={`${url}-${i}`} className={`relative h-24 w-20 border-2 ${url === form.imageUrl ? 'border-gold' : 'border-sand'}`}>
                    <img src={url} alt={`Gallery ${i + 1}`} className="h-full w-full object-cover" />
                    <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/70 px-1 py-0.5">
                      <button type="button" onClick={() => setForm({ ...form, imageUrl: url })} title="Make main photo" className="text-amber">
                        <Star size={12} fill={url === form.imageUrl ? '#f7bf17' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextG = form.gallery.filter((u) => u !== url);
                          setForm({ ...form, gallery: nextG, imageUrl: form.imageUrl === url ? (nextG[0] || '') : form.imageUrl });
                        }}
                        title="Remove from gallery"
                        className="text-white"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <input value={galleryUrlInput} onChange={(e) => setGalleryUrlInput(e.target.value)} placeholder="Paste an image URL to add to gallery (https://...)" className="min-w-[220px] flex-1 border border-[#dfd5c3] bg-white px-3 py-2 text-xs text-ink outline-none focus:border-gold" />
                <button type="button" onClick={addGalleryUrl} className="border border-[#e5b321] px-4 py-2 text-xs font-bold text-ink hover:bg-[#fff3cf] hover:text-ink">Add URL</button>
              </div>
            </div>
          </section>

          {/* Notes & Flags */}
          <section>
            <h3 className="border-b border-sand pb-2 font-editorial text-xl font-bold text-ink">4. Olfactory Notes, Badge &amp; Flags</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className={labelCls}>
                Top Notes (comma-separated)
                <input value={form.topNotes} onChange={(e) => setForm({ ...form, topNotes: e.target.value })} placeholder="Saffron, Bergamot" className={inputCls} />
              </label>
              <label className={labelCls}>
                Heart Notes (comma-separated)
                <input value={form.heartNotes} onChange={(e) => setForm({ ...form, heartNotes: e.target.value })} placeholder="Rose, Amber" className={inputCls} />
              </label>
              <label className={labelCls}>
                Base Notes (comma-separated)
                <input value={form.baseNotes} onChange={(e) => setForm({ ...form, baseNotes: e.target.value })} placeholder="Oud, Vanilla" className={inputCls} />
              </label>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className={labelCls}>
                Badge Tag (optional — e.g. Flagship, Bestseller, New)
                <input value={form.badge} onChange={(e) => setForm({ ...form, badge: e.target.value })} placeholder="Limited Edition" className={inputCls} />
              </label>
              <label className={labelCls}>
                Sort Priority (higher order number = lower down)
                <input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} className={inputCls} />
              </label>
            </div>

            <div className="mt-5 flex flex-wrap gap-x-8 gap-y-4 border border-sand bg-cream p-4 text-xs font-semibold text-ink">
              {[
                { key: 'active' as const, label: 'Active (visible in shop)' },
                { key: 'featured' as const, label: 'Featured' },
                { key: 'bestseller' as const, label: 'Bestseller' },
                { key: 'newArrival' as const, label: 'New Arrival' },
              ].map((f) => (
                <label key={f.key} className="inline-flex cursor-pointer items-center gap-2.5">
                  <input type="checkbox" checked={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.checked })} className="h-4 w-4 accent-gold" />
                  {f.label}
                </label>
              ))}
            </div>
          </section>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Product?"
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeleteTarget(null)} className="border border-[#dfd5c3] bg-white px-4 py-2.5 text-xs font-semibold">Cancel</button>
            <button type="button" disabled={deleting} onClick={confirmDelete} className="bg-red-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-red-700">
              {deleting ? 'Deleting…' : 'Yes, Delete Product'}
            </button>
          </div>
        }
      >
        {deleteTarget && (
          <div className="text-sm leading-relaxed text-stone-700">
            <p>Are you sure you want to permanently delete <strong className="text-ink">{deleteTarget.name}</strong> ({deleteTarget.sku})?</p>
            <p className="mt-2 text-xs text-stone-500">This removes its size variants and product reviews. Past order history keeps its original item names. To simply hide it from shoppers instead, toggle "Live" off in the products table.</p>
          </div>
        )}
      </Modal>
    </div>
  );
};
