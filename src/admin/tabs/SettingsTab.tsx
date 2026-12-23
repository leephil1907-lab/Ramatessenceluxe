import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CheckCircle2, ImagePlus, Loader2, Plus, Save, ShieldCheck, Trash2, Upload } from 'lucide-react';
import type { AdminSettingsResponse, HeroSlide, SettingsSections } from '../../lib/types';
import { adminFetch, money } from '../adminApi';
import { inputCls, labelCls, StatusBadge } from '../components/Modal';

type SubTab = 'brand' | 'gallery' | 'contact' | 'payments' | 'delivery' | 'social' | 'policies' | 'tracking';

export const SettingsTab: React.FC = () => {
  const [sections, setSections] = useState<SettingsSections | null>(null);
  const [integrations, setIntegrations] = useState<AdminSettingsResponse['integrations'] | null>(null);
  const [subTab, setSubTab] = useState<SubTab>('brand');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');

  const load = async () => {
    setLoading(true);
    setMsg(null);
    try {
      const res = await adminFetch<AdminSettingsResponse>('/api/admin/settings');
      setSections(res.settings);
      setIntegrations(res.integrations);
      setDirty(false);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not load settings.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const updateSection = <K extends keyof SettingsSections>(key: K, value: SettingsSections[K]) => {
    if (!sections) return;
    setSections({ ...sections, [key]: value });
    setDirty(true);
    setMsg(null);
  };

  const save = async () => {
    if (!sections) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await adminFetch<{ ok: boolean; settings: SettingsSections; message: string }>('/api/admin/settings', {
        method: 'PUT',
        body: sections,
      });
      setSections(res.settings);
      setDirty(false);
      setMsg({ ok: true, text: res.message || 'Settings saved. Changes are live on your storefront immediately.' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not save settings.' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !sections) {
    return <div className="py-20 text-center text-xs text-stone-500">Loading store settings from PostgreSQL…</div>;
  }

  const uploadToMedia = async (file: File): Promise<string> => {
    if (!file.type.startsWith('image/')) throw new Error('Please choose an image file (JPG, PNG or WebP).');
    if (file.size > 6 * 1024 * 1024) throw new Error('Please choose a photo smaller than 6 MB.');
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => reject(new Error('Could not read that image.'));
      r.readAsDataURL(file);
    });
    const res = await adminFetch<{ url?: string }>('/api/admin/media', {
      method: 'POST',
      body: { data: dataUrl, filename: file.name },
    });
    if (!res.url) throw new Error('The server did not return an image URL.');
    return res.url;
  };

  const runUpload = async (tag: string, file: File | undefined, onDone: (url: string) => void) => {
    if (!file) return;
    setUploading(tag);
    setMsg(null);
    try {
      const url = await uploadToMedia(file);
      onDone(url);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Image upload failed.' });
    } finally {
      setUploading(null);
    }
  };

  const heroSlides: HeroSlide[] = Array.isArray(sections.brand.heroSlides)
    ? sections.brand.heroSlides.map((s) => (typeof s === 'string' ? { image: s, caption: '', position: 'center center', mobilePosition: 'center center' } : { position: 'center center', mobilePosition: s?.position || 'center center', ...s }))
    : [];

  const setHeroSlides = (next: HeroSlide[]) => {
    updateSection('brand', { ...sections.brand, heroSlides: next });
  };

  const updateSlide = (idx: number, patch: Partial<HeroSlide>) => {
    setHeroSlides(heroSlides.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= heroSlides.length) return;
    const copy = [...heroSlides];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setHeroSlides(copy);
  };

  const galleryList: string[] = Array.isArray(sections.reviewsGallery) ? sections.reviewsGallery : [];
  const setGalleryList = (next: string[]) => updateSection('reviewsGallery', next);

  const tabs: { id: SubTab; label: string }[] = [
    { id: 'brand', label: 'Brand & Hero' },
    { id: 'gallery', label: 'WhatsApp Reviews Gallery' },
    { id: 'contact', label: 'WhatsApp & Contact' },
    { id: 'payments', label: 'Payments & Bank' },
    { id: 'delivery', label: 'Delivery & Fees' },
    { id: 'social', label: 'Social Links' },
    { id: 'policies', label: 'Policies & SEO' },
    { id: 'tracking', label: 'Ad Tracking' },
  ];

  const bankReady = Boolean(sections.payments.bankName && sections.payments.accountName && sections.payments.accountNumber);

  return (
    <div className="space-y-5 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-3xl font-bold text-ink">Store Settings</h2>
          <p className="text-xs text-stone-500">Connected directly to your storefront — WhatsApp, bank details, delivery fees, hero text and more are honored at checkout.</p>
        </div>
        <button type="button" onClick={save} disabled={saving || !dirty} className={`inline-flex items-center gap-2 px-5 py-3 text-xs font-bold ${dirty ? 'bg-[#d3b677] text-ink hover:bg-[#c4a15d]' : 'bg-stone-200 text-stone-500'}`}>
          <Save size={14} /> {saving ? 'Saving…' : dirty ? 'Save Changes' : 'Saved'}
        </button>
      </div>

      {msg && (
        <div className={`flex items-start gap-2.5 border px-4 py-3 text-xs leading-relaxed ${msg.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-800'}`}>
          {msg.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-sand pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`shrink-0 px-4 py-2.5 text-xs font-bold transition ${subTab === t.id ? 'bg-[#d3b677] text-ink' : 'bg-white text-stone-700 ring-1 ring-sand hover:border-gold'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="border border-sand bg-white p-5 sm:p-8">
        {subTab === 'brand' && (
          <div className="space-y-5">
            <div>
              <h3 className="font-editorial text-2xl font-bold text-ink">Brand Identity &amp; Homepage Hero</h3>
              <p className="mt-1 text-xs text-stone-500">These fields control the main banner and logo text on your storefront.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className={labelCls}>Brand Name<input value={sections.brand.name} onChange={(e) => updateSection('brand', { ...sections.brand, name: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Tagline (footer &amp; story page)<input value={sections.brand.tagline} onChange={(e) => updateSection('brand', { ...sections.brand, tagline: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Brand Slogan (header ribbon &amp; footer)<input value={sections.brand.slogan} onChange={(e) => updateSection('brand', { ...sections.brand, slogan: e.target.value })} className={inputCls} placeholder="Evoke the essence of uniqueness" /></label>
              <label className={labelCls}>Hero Main Headline<input value={sections.brand.heroTitle} onChange={(e) => updateSection('brand', { ...sections.brand, heroTitle: e.target.value })} className={inputCls} /></label>
              <label className={`${labelCls} sm:col-span-2`}>Hero Subtitle (short paragraph below headline)<textarea rows={3} value={sections.brand.heroSubtitle} onChange={(e) => updateSection('brand', { ...sections.brand, heroSubtitle: e.target.value })} className={inputCls} /></label>
              <label className={`${labelCls} sm:col-span-2`}>
                <span className="inline-flex items-center gap-1.5"><ShieldCheck size={14} className="text-gold" /> CAC Business Trust Label</span>
                <input
                  aria-label="CAC business trust label"
                  value={sections.brand.cacLabel || ''}
                  onChange={(e) => updateSection('brand', { ...sections.brand, cacLabel: e.target.value })}
                  placeholder="CAC Registered Business"
                  className={inputCls}
                />
                <span className="mt-1 block text-[11px] font-normal text-stone-500">Shown beside the CAC seal on the hero, footer, About and Contact pages.</span>
              </label>
              <label className={labelCls}>
                <span className="inline-flex items-center gap-1.5">CAC Registration Number (BN)</span>
                <input
                  aria-label="CAC registration number"
                  value={sections.brand.cacRegNumber || ''}
                  onChange={(e) => updateSection('brand', { ...sections.brand, cacRegNumber: e.target.value })}
                  placeholder="8147467"
                  className={inputCls}
                />
              </label>
              <label className={labelCls}>
                <span className="inline-flex items-center gap-1.5">Registered Business Name (on CAC Certificate)</span>
                <input
                  aria-label="Registered business name on CAC certificate"
                  value={sections.brand.cacBusinessName || ''}
                  onChange={(e) => updateSection('brand', { ...sections.brand, cacBusinessName: e.target.value })}
                  placeholder="RAMAT_ESSENCE-LUXE"
                  className={inputCls}
                />
                <span className="mt-1 block text-[11px] font-normal text-stone-500">Internal reference for the registered CAC business name — displayed publicly with the CAC emblem badge.</span>
              </label>
            </div>

            {/* Cinematic Hero Slides Editor */}
            <div className="border-t border-sand pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-editorial text-2xl font-bold text-ink">Cinematic Hero Photo Slides ({heroSlides.length} of 12)</h4>
                  <p className="mt-1 max-w-2xl text-xs leading-relaxed text-stone-600">
                    These photos rotate in the main <strong>hero carousel</strong> beside “Smell Like Luxury. Feel Like Royalty.” Default slides lead with clear perfume bottle shots — recommended for best results on both phones and desktops.
                    <strong> You can add your next ~5 photos right here</strong> — upload them from your phone/computer or paste an image link, then click <strong>Save Changes</strong> at the top!
                  </p>
                </div>
                <button
                  type="button"
                  disabled={heroSlides.length >= 12 || Boolean(uploading)}
                  onClick={() => setHeroSlides([...heroSlides, { image: '', caption: '', position: 'center center', mobilePosition: 'center top' }])}
                  className="inline-flex items-center gap-1.5 bg-[#d3b677] px-4 py-2.5 text-xs font-bold text-ink disabled:opacity-40"
                >
                  <Plus size={14} /> Add Slide Slot
                </button>
              </div>

              {heroSlides.some((s) => !s.image.trim()) && (
                <p className="mt-3 border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Tip: fill or upload an image into every empty slide slot before saving (or remove the empty slot).
                </p>
              )}

              <div className="mt-5 space-y-4">
                {heroSlides.map((slide, idx) => (
                  <div key={idx} className="rounded-sm border border-sand bg-cream/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-ink">Slide {idx + 1}{slide.image.includes('hero-lady-yellow') ? ' · Yellow-Sweater Muse' : ''}</p>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => moveSlide(idx, -1)} disabled={idx === 0} aria-label={`Move hero slide ${idx + 1} up`} className="p-2 text-stone-600 hover:bg-white disabled:opacity-30" title="Move up"><ArrowUp size={15} /></button>
                        <button type="button" onClick={() => moveSlide(idx, 1)} disabled={idx === heroSlides.length - 1} aria-label={`Move hero slide ${idx + 1} down`} className="p-2 text-stone-600 hover:bg-white disabled:opacity-30" title="Move down"><ArrowDown size={15} /></button>
                        <button
                          type="button"
                          onClick={() => setHeroSlides(heroSlides.filter((_, i) => i !== idx))}
                          disabled={heroSlides.length <= 1}
                          aria-label={`Remove hero slide ${idx + 1}`}
                          className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-30"
                          title={heroSlides.length <= 1 ? 'Keep at least one slide' : 'Remove slide'}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid items-start gap-4 md:grid-cols-12">
                      <div className="md:col-span-3">
                        {slide.image ? (
                          <img src={slide.image} alt={`Hero slide ${idx + 1} preview`} className="h-32 w-full rounded-xl border border-sand bg-cream object-contain" />
                        ) : (
                          <div className="flex h-32 w-full items-center justify-center rounded-sm border border-dashed border-stone-300 bg-white text-[11px] text-stone-400">No image yet</div>
                        )}
                        <label className="mt-2 flex cursor-pointer items-center justify-center gap-1.5 border border-[#c4a15d] bg-white px-3 py-2 text-[11px] font-bold text-ink hover:bg-[#fff3cf] hover:text-ink">
                          {uploading === `slide-${idx}` ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                          {uploading === `slide-${idx}` ? 'Uploading…' : 'Upload Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            aria-label={`Upload hero slide ${idx + 1} photo`}
                            disabled={Boolean(uploading)}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              runUpload(`slide-${idx}`, f, (url) => updateSlide(idx, { image: url }));
                            }}
                          />
                        </label>
                      </div>
                      <div className="space-y-3 md:col-span-9">
                        <label className={labelCls}>
                          Image URL (/assets/…, /media/… or https://…)
                          <input
                            aria-label={`Hero slide ${idx + 1} image URL`}
                            value={slide.image}
                            onChange={(e) => updateSlide(idx, { image: e.target.value })}
                            placeholder="/assets/brand/hero-lady-yellow.webp or https://…"
                            className={inputCls}
                          />
                        </label>
                        <label className={labelCls}>
                          Caption (short label on slide)
                          <input
                            aria-label={`Hero slide ${idx + 1} caption`}
                            value={slide.caption || ''}
                            onChange={(e) => updateSlide(idx, { caption: e.target.value })}
                            placeholder="e.g. Our Signature Gold Bottle"
                            className={inputCls}
                          />
                        </label>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className={labelCls}>
                            Desktop Focus Position
                            <input
                              aria-label={`Hero slide ${idx + 1} desktop position`}
                              value={slide.position || 'center center'}
                              onChange={(e) => updateSlide(idx, { position: e.target.value })}
                              placeholder="center center"
                              className={inputCls}
                            />
                            <span className="mt-1 block text-[10px] font-normal text-stone-500">e.g. <code>center center</code>, <code>left center</code> or <code>70% center</code></span>
                          </label>
                          <label className={labelCls}>
                            Mobile Focus Position
                            <input
                              aria-label={`Hero slide ${idx + 1} mobile position`}
                              value={slide.mobilePosition || slide.position || 'center top'}
                              onChange={(e) => updateSlide(idx, { mobilePosition: e.target.value })}
                              placeholder="center top"
                              className={inputCls}
                            />
                            <span className="mt-1 block text-[10px] font-normal text-stone-500">For faces/people on phones, use <code>center top</code></span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick upload brand-new slide */}
              <label className="mt-5 flex flex-wrap cursor-pointer items-center justify-center gap-2 border-2 border-dashed border-gold/40 bg-[#fbf7ef] px-4 py-5 text-center text-xs font-bold text-ink transition hover:border-gold">
                {uploading === 'new-hero' ? <Loader2 size={16} className="animate-spin text-gold" /> : <ImagePlus size={16} className="text-gold" />}
                {uploading === 'new-hero' ? 'Uploading new hero photo…' : `+ Upload a New Hero Photo from Device (adds directly to carousel)`}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  aria-label="Upload a brand new hero slide photo"
                  disabled={Boolean(uploading) || heroSlides.length >= 12}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    runUpload('new-hero', f, (url) => {
                      setHeroSlides([...heroSlides.filter((s) => s.image.trim()), { image: url, caption: 'Ramat Essence Luxe', position: 'center center', mobilePosition: 'center top' }]);
                    });
                  }}
                />
              </label>
              <p className="mt-2 text-[11px] text-stone-500">
                Tip: the 3 default brand photos live in <code>/assets/brand/</code>. Keep <code>wa-review-6.webp</code> and all WhatsApp screenshots in the Reviews Gallery tab below — not in the hero!
              </p>
            </div>
          </div>
        )}

        {subTab === 'gallery' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-editorial text-2xl font-bold text-ink">WhatsApp Customer Feedback Gallery</h3>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-stone-600">
                These <strong>{galleryList.length}</strong> real WhatsApp screenshots appear in “Real Conversations Only — WhatsApp Customer Feedback Gallery” on your Reviews page and on your homepage too.
                Each screenshot keeps its natural shape and size (never cropped), so tall chats and short wide messages like “I love the perfume…” both look clean.
              </p>
              <p className="mt-2 text-xs font-semibold text-emerald-800">
                Kept 100% separate from website star reviews: adding or removing screenshots here never changes your store’s review ratings or counts.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-3 border border-sand bg-cream p-4">
              <label className={`${labelCls} min-w-[220px] flex-1`}>
                Image Path or URL
                <input
                  aria-label="New review screenshot URL"
                  value={newGalleryUrl}
                  onChange={(e) => setNewGalleryUrl(e.target.value)}
                  placeholder="/assets/brand/wa-review-8.webp or https://…"
                  className={inputCls}
                />
              </label>
              <button
                type="button"
                disabled={!newGalleryUrl.trim() || galleryList.length >= 24}
                onClick={() => {
                  const v = newGalleryUrl.trim();
                  if (!v) return;
                  setGalleryList([...galleryList, v]);
                  setNewGalleryUrl('');
                }}
                className="inline-flex items-center gap-1.5 bg-[#d3b677] px-4 py-3 text-xs font-bold text-ink disabled:opacity-40"
              >
                <Plus size={14} /> Add by Path/URL
              </button>
              <label className={`inline-flex cursor-pointer items-center gap-2 px-4 py-3 text-xs font-bold text-obsidian ${galleryList.length >= 24 || uploading ? 'opacity-40' : 'bg-[#d3b677] hover:bg-[#c4a15d]'}`}>
                {uploading === 'gallery' ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                {uploading === 'gallery' ? 'Uploading…' : 'Upload Screenshot(s)'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  aria-label="Upload WhatsApp review screenshots"
                  disabled={Boolean(uploading) || galleryList.length >= 24}
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []).slice(0, 24 - galleryList.length);
                    e.target.value = '';
                    if (!files.length) return;
                    setUploading('gallery');
                    const urls: string[] = [];
                    try {
                      for (const f of files) urls.push(await uploadToMedia(f));
                      const freshList = [...(Array.isArray(sections.reviewsGallery) ? sections.reviewsGallery : []), ...urls];
                      setSections((prev) => (prev ? { ...prev, reviewsGallery: freshList } : prev));
                      setDirty(true);
                    } catch (err) {
                      setMsg({ ok: false, text: err instanceof Error ? err.message : 'One or more uploads failed.' });
                    } finally {
                      setUploading(null);
                    }
                  }}
                />
              </label>
            </div>

            {galleryList.length === 0 ? (
              <div className="border border-dashed border-sand p-10 text-center text-xs text-stone-500">No screenshots in the gallery yet. Upload your real WhatsApp review screenshots above.</div>
            ) : (
              <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>*]:mb-4">
                {galleryList.map((src, idx) => (
                  <div key={`${src}-${idx}`} className="break-inside-avoid rounded-sm border border-sand bg-white p-2.5 shadow-sm">
                    <img src={src} alt={`Review screenshot ${idx + 1}`} className="block h-auto w-full rounded-sm bg-cream" />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-stone-600">Screenshot #{idx + 1}</span>
                      <div className="flex items-center gap-1">
                        <button type="button" disabled={idx === 0} onClick={() => { const c = [...galleryList]; [c[idx - 1], c[idx]] = [c[idx], c[idx - 1]]; setGalleryList(c); }} aria-label={`Move review screenshot ${idx + 1} earlier`} className="p-1.5 text-stone-600 hover:bg-cream disabled:opacity-30"><ArrowLeft size={13} /></button>
                        <button type="button" disabled={idx === galleryList.length - 1} onClick={() => { const c = [...galleryList]; [c[idx + 1], c[idx]] = [c[idx], c[idx + 1]]; setGalleryList(c); }} aria-label={`Move review screenshot ${idx + 1} later`} className="p-1.5 text-stone-600 hover:bg-cream disabled:opacity-30"><ArrowRight size={13} /></button>
                        <button type="button" onClick={() => setGalleryList(galleryList.filter((_, i) => i !== idx))} aria-label={`Remove review screenshot ${idx + 1}`} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50">
                          <Trash2 size={12} /> Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {subTab === 'contact' && (
          <div className="space-y-5">
            <div>
              <h3 className="font-editorial text-2xl font-bold text-ink">WhatsApp &amp; Customer Support Details</h3>
              <p className="mt-1 text-xs text-stone-500">Used in the header, WhatsApp floating button, product pages, checkout and footer.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className={labelCls}>
                WhatsApp Number * (Nigeria or international format)
                <input value={sections.contact.whatsapp} onChange={(e) => updateSection('contact', { ...sections.contact, whatsapp: e.target.value })} className={inputCls} placeholder="e.g. 09066197997 or 2349066197997" />
                <span className="mt-1 block text-[11px] font-normal text-stone-400">Numbers starting with 0 are automatically converted to +234 (Nigeria) format.</span>
              </label>
              <label className={labelCls}>Support Hours<input value={sections.contact.supportHours} onChange={(e) => updateSection('contact', { ...sections.contact, supportHours: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Business Email (single public email)<input type="email" value={sections.contact.email} onChange={(e) => updateSection('contact', { ...sections.contact, email: e.target.value })} className={inputCls} /></label>
            </div>
          </div>
        )}

        {subTab === 'payments' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-editorial text-2xl font-bold text-ink">Payment Methods &amp; Bank Account</h3>
              <p className="mt-1 text-xs text-stone-500">What you enter here controls which payment options customers see at checkout.</p>
            </div>

            <div className="border border-sand bg-cream p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-ink">Bank Transfer at Checkout</p>
                <StatusBadge tone={bankReady ? 'green' : 'amber'}>{bankReady ? 'Enabled (all 3 fields filled)' : 'Hidden until Bank Name, Account Name & Number are entered'}</StatusBadge>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <label className={labelCls}>Bank Name<input value={sections.payments.bankName} onChange={(e) => updateSection('payments', { ...sections.payments, bankName: e.target.value })} placeholder="e.g. Opay, Moniepoint, GTBank" className={inputCls} /></label>
                <label className={labelCls}>Account Name<input value={sections.payments.accountName} onChange={(e) => updateSection('payments', { ...sections.payments, accountName: e.target.value })} className={inputCls} /></label>
                <label className={labelCls}>Account Number<input inputMode="numeric" value={sections.payments.accountNumber} onChange={(e) => updateSection('payments', { ...sections.payments, accountNumber: e.target.value })} className={inputCls} /></label>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-stone-600">Customers who pay by bank transfer place their order, see these exact details, and upload a receipt photo — which then appears for you in Orders.</p>
            </div>

            <div className="border border-sand bg-cream p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-ink">Paystack Online Card / Transfer Payments</p>
                <StatusBadge tone={integrations?.paystack.secretConfigured && sections.payments.paystackPublicKey ? 'green' : 'amber'}>
                  {integrations?.paystack.secretConfigured && sections.payments.paystackPublicKey ? 'Paystack Enabled' : 'Paystack Disabled'}
                </StatusBadge>
              </div>
              <label className={`${labelCls} mt-4`}>
                Paystack Public Key (pk_test_... or pk_live_...)
                <input value={sections.payments.paystackPublicKey} onChange={(e) => updateSection('payments', { ...sections.payments, paystackPublicKey: e.target.value })} placeholder="pk_test_xxxxxxxxxxxxxxxx" className={`${inputCls} font-mono`} />
              </label>
              <p className="mt-3 text-xs leading-relaxed text-stone-600">
                <strong>PAYSTACK_SECRET_KEY status:</strong>{' '}
                {integrations?.paystack.secretConfigured ? 'Configured on server ✓' : 'NOT set on server — add it in Render → Environment Variables for security.'}
                {' '}Both keys are required before Paystack is shown at checkout. Secret keys never belong in database public settings.
              </p>
            </div>

            <div className="border border-sand bg-cream p-4 text-xs leading-relaxed text-stone-600">
              <p><strong>WhatsApp Ordering:</strong> {sections.contact.whatsapp ? 'Enabled (uses the WhatsApp number in Contact tab).' : 'Enable by adding a WhatsApp number in the Contact tab.'}</p>
            </div>
          </div>
        )}

        {subTab === 'tracking' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-editorial text-2xl font-bold text-ink">Meta Pixel &amp; Google Analytics (Before Running Ads)</h3>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-stone-600">
                Leave either box blank to keep that tracker completely off (nothing loads at all when blank). Tracking only activates with a real Meta Pixel ID (numbers only) and/or GA4 Measurement ID (starts with G-).
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className={labelCls}>
                Meta Pixel ID
                <input
                  value={sections.tracking?.metaPixelId || ''}
                  onChange={(e) => updateSection('tracking', { ...sections.tracking, metaPixelId: e.target.value, gaMeasurementId: sections.tracking?.gaMeasurementId || '' })}
                  className={inputCls}
                  placeholder="e.g. 1234567890123456 (leave blank to disable)"
                  autoComplete="off"
                />
              </label>
              <label className={labelCls}>
                GA4 Measurement ID
                <input
                  value={sections.tracking?.gaMeasurementId || ''}
                  onChange={(e) => updateSection('tracking', { ...sections.tracking, metaPixelId: sections.tracking?.metaPixelId || '', gaMeasurementId: e.target.value })}
                  className={inputCls}
                  placeholder="G-XXXXXXXXXX (leave blank to disable)"
                  autoComplete="off"
                />
              </label>
            </div>
            <div className="rounded-xl border border-sand bg-cream p-4 text-xs leading-relaxed text-stone-700">
              <p className="font-semibold text-ink">What is measured once IDs are saved:</p>
              <p className="mt-1">Page views on every page and navigation, ViewContent on perfume pages, Add to cart when items enter the bag, and InitiateCheckout / begin_checkout on checkout.</p>
              <p className="mt-2"><strong>Purchases</strong> are only reported after our server confirms an order is <strong>paid</strong> (never on unpaid orders or upload receipts alone).</p>
              <p className="mt-2 text-stone-500">Advanced option: you can also set <code>META_PIXEL_ID</code> and <code>GA_MEASUREMENT_ID</code> in Render Environment Variables — non-empty values there take priority over these boxes.</p>
            </div>
          </div>
        )}

        {subTab === 'delivery' && (
          <div className="space-y-5">
            <div>
              <h3 className="font-editorial text-2xl font-bold text-ink">Delivery Zones, Fees &amp; Free-Shipping Rule</h3>
              <p className="mt-1 text-xs text-stone-500">Checkout calculates exact delivery fees from this list (and the cart shows the same preview).</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelCls}>
                Free Delivery Threshold (in ₦ — e.g. 120000 = ₦120,000; 0 turns it off)
                <input type="number" min={0} value={sections.delivery.freeShippingThresholdNgn} onChange={(e) => updateSection('delivery', { ...sections.delivery, freeShippingThresholdNgn: Math.max(0, Number(e.target.value)) })} className={inputCls} />
              </label>
              <div className="flex items-end pb-2 text-xs text-stone-600">
                Current rule: {sections.delivery.freeShippingThresholdNgn > 0 ? `Free delivery on subtotals of ${money(sections.delivery.freeShippingThresholdNgn)}+` : 'No automatic free delivery'}
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-600">Delivery Zones ({sections.delivery.zones.length})</p>
              {sections.delivery.zones.map((z, idx) => (
                <div key={`${z.id}-${idx}`} className="flex flex-wrap items-center gap-3 border border-sand bg-cream p-3">
                  <input
                    value={z.name}
                    aria-label={`Zone ${idx + 1} name`}
                    onChange={(e) => {
                      const next = sections.delivery.zones.map((x, i) => i === idx ? { ...x, name: e.target.value } : x);
                      updateSection('delivery', { ...sections.delivery, zones: next });
                    }}
                    placeholder="Zone name (e.g. Lagos Mainland)"
                    className="min-w-[180px] flex-1 border border-[#dfd5c3] bg-white px-3 py-2 text-xs outline-none focus:border-gold"
                  />
                  <label className="flex items-center gap-1.5 text-xs text-stone-600">
                    Fee ₦
                    <input
                      type="number"
                      min={0}
                      aria-label={`Zone ${idx + 1} fee`}
                      value={z.feeNgn}
                      onChange={(e) => {
                        const next = sections.delivery.zones.map((x, i) => i === idx ? { ...x, feeNgn: Number(e.target.value) } : x);
                        updateSection('delivery', { ...sections.delivery, zones: next });
                      }}
                      className="w-28 border border-[#dfd5c3] bg-white px-2 py-2 text-xs outline-none focus:border-gold"
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={`Remove zone ${z.name}`}
                    onClick={() => updateSection('delivery', { ...sections.delivery, zones: sections.delivery.zones.filter((_, i) => i !== idx) })}
                    className="ml-auto p-2 text-red-500 hover:bg-red-50"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => updateSection('delivery', { ...sections.delivery, zones: [...sections.delivery.zones, { id: `zone-${Date.now()}`, name: 'New Delivery Area', feeNgn: 5000, eta: '' }] })}
                className="inline-flex items-center gap-1.5 border border-[#c4a15d] px-4 py-2 text-xs font-bold text-ink hover:bg-[#fff3cf] hover:text-ink"
              >
                <Plus size={13} /> Add Delivery Zone
              </button>
            </div>

            <label className={labelCls}>
              Delivery Information Note (shown on Delivery &amp; Returns page)
              <textarea rows={3} value={sections.delivery.note} onChange={(e) => updateSection('delivery', { ...sections.delivery, note: e.target.value })} className={inputCls} />
            </label>
          </div>
        )}

        {subTab === 'social' && (
          <div className="space-y-5">
            <div>
              <h3 className="font-editorial text-2xl font-bold text-ink">Official Social Media Links</h3>
              <p className="mt-1 text-xs text-stone-500">Pre-filled with your verified Ramat Essence Luxe pages below (Instagram, TikTok with the extra “s”, Facebook and your Google Business Profile).</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className={labelCls}>Instagram URL<input value={sections.social.instagram} onChange={(e) => updateSection('social', { ...sections.social, instagram: e.target.value })} placeholder="https://www.instagram.com/ramatessenceluxe" className={inputCls} /></label>
              <label className={labelCls}>TikTok URL<input value={sections.social.tiktok} onChange={(e) => updateSection('social', { ...sections.social, tiktok: e.target.value })} placeholder="https://www.tiktok.com/@ramatesseceluxe" className={inputCls} /></label>
              <label className={labelCls}>Facebook URL (optional)<input value={sections.social.facebook} onChange={(e) => updateSection('social', { ...sections.social, facebook: e.target.value })} placeholder="https://www.facebook.com/profile.php?id=61597999071946" className={inputCls} /></label>
              <label className={labelCls}>Google Business Profile URL<input value={sections.social.googleBusiness || ''} onChange={(e) => updateSection('social', { ...sections.social, googleBusiness: e.target.value })} placeholder="https://maps.app.goo.gl/..." className={inputCls} /></label>
            </div>
          </div>
        )}

        {subTab === 'policies' && (
          <div className="space-y-5">
            <h3 className="font-editorial text-2xl font-bold text-ink">Return Policy &amp; Search Engine SEO</h3>
            <label className={labelCls}>
              Return Policy (shown on Product pages &amp; Delivery/Returns page)
              <textarea rows={4} value={sections.returnPolicy} onChange={(e) => updateSection('returnPolicy', e.target.value)} className={inputCls} />
            </label>
            <label className={labelCls}>
              SEO Page Title
              <input value={sections.seo.title} onChange={(e) => updateSection('seo', { ...sections.seo, title: e.target.value })} className={inputCls} />
            </label>
            <label className={labelCls}>
              SEO Meta Description
              <textarea rows={3} value={sections.seo.description} onChange={(e) => updateSection('seo', { ...sections.seo, description: e.target.value })} className={inputCls} />
            </label>
          </div>
        )}
      </div>

      {dirty && (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 border border-gold bg-white/95 px-5 py-3.5 text-ink shadow-xl backdrop-blur">
          <p className="flex items-center gap-2 text-xs font-semibold"><Loader2 size={0} /> You have unsaved changes.</p>
          <button type="button" disabled={saving} onClick={save} className="btn-gold px-6 py-2.5 text-xs font-bold uppercase tracking-wider">
            {saving ? 'Saving…' : 'Save All Settings'}
          </button>
        </div>
      )}
    </div>
  );
};
