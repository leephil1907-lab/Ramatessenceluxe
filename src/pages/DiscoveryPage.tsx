import React, { useMemo, useState } from 'react';
import { ArrowRight, Building2, Gift, Mail, MessageCircle, PackageCheck, Sparkles } from 'lucide-react';
import { Link, waLink } from '../lib/router';
import { apiFetch, formatNgn } from '../lib/api';
import { usePageMeta, useStore } from '../lib/store';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Skeletons';

const FAMILY_GUIDE: Record<string, { mood: string; blurb: string; vibe: string }> = {
  'Amber & Gourmand': { mood: 'Warm, Sweet & Addictive', blurb: 'Vanilla, caramel, saffron and warm amber accords that feel plush and indulgent — beloved for evenings and special moments.', vibe: 'Cozy evenings, date nights & compliments' },
  'Oud & Woody': { mood: 'Rich, Regal & Commanding', blurb: 'Deep agarwood (oud), sandalwood, incense and cedar — timeless depth with strong presence and lasting power.', vibe: 'Signature presence, weddings & owambe' },
  'Fresh & Aromatic': { mood: 'Crisp, Clean & Energizing', blurb: 'Citrus, aromatic herbs and clean aquatic brightness that feel refreshing and sharp in warm tropical weather.', vibe: 'Daytime wear, office & everyday freshness' },
  'Leather & Spicy': { mood: 'Bold, Dark & Confident', blurb: 'Suede, rich leather, black pepper and smoky spice accords with unmistakable character and edge.', vibe: 'Statement nights & bold confidence' },
  'Floral & Fruity': { mood: 'Radiant, Blooming & Playful', blurb: 'Luminous rose, jasmine, orchard fruits and juicy berries — bright, joyful and effortlessly feminine or unisex.', vibe: 'Everyday glow & cheerful gifting' },
};

export const DiscoveryPage: React.FC = () => {
  const { products, productsLoading, productsError, config } = useStore();
  usePageMeta('Scent Discovery, Gift Boxes & Wholesale — Ramat Essence Luxe');

  const families = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      if (p.scentFamily) map.set(p.scentFamily, (map.get(p.scentFamily) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [products]);

  const [activeFamily, setActiveFamily] = useState<string>('');

  const currentFamily = useMemo(() => {
    if (activeFamily && families.some((f) => f.name === activeFamily)) return activeFamily;
    return families[0]?.name || '';
  }, [activeFamily, families]);

  const familyProducts = useMemo(
    () => products.filter((p) => p.scentFamily === currentFamily).slice(0, 3),
    [products, currentFamily]
  );

  const discoverySets = useMemo(() => {
    const matches = products.filter((p) => p.category === 'Discovery Sets');
    const extras = products.filter((p) => (p.category === 'Eau de Parfum' || p.category === 'Perfume Oils') && !matches.some((m) => m.id === p.id));
    return [...matches, ...extras].slice(0, 4);
  }, [products]);

  const [wsForm, setWsForm] = useState({ name: '', email: '', phone: '', estimatedUnits: 50, message: '' });
  const [wsState, setWsState] = useState<{ loading: boolean; result: { ok: boolean; text: string } | null }>({ loading: false, result: null });

  const submitWholesale = async (e: React.FormEvent) => {
    e.preventDefault();
    setWsState({ loading: true, result: null });
    try {
      const res = await apiFetch<{ message: string }>('/api/wholesale', {
        method: 'POST',
        body: {
          name: wsForm.name,
          customerEmail: wsForm.email,
          phone: wsForm.phone,
          estimatedUnits: wsForm.estimatedUnits,
          message: wsForm.message,
        },
      });
      setWsState({ loading: false, result: { ok: true, text: res.message } });
      setWsForm({ name: '', email: '', phone: '', estimatedUnits: 50, message: '' });
    } catch (err) {
      setWsState({ loading: false, result: { ok: false, text: err instanceof Error ? err.message : 'Could not submit inquiry right now.' } });
    }
  };

  const familyInfo = FAMILY_GUIDE[currentFamily] || {
    mood: currentFamily,
    blurb: 'Explore this scent family from our curated Ramat Essence Luxe collection.',
    vibe: 'Crafted for Nigeria’s lifestyle',
  };

  return (
    <div>
      {/* Bright editorial hero */}
      <section className="bg-gradient-to-br from-[#fff4cf] via-[#fffaf0] to-white text-ink border-b border-[#efdfba]">
        <div className="mx-auto max-w-[1360px] px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-gold">Gifting · Discovery Sets · Bulk Supply</p>
          <h1 className="mt-5 max-w-3xl font-editorial text-5xl leading-[1.04] font-bold sm:text-6xl lg:text-[72px]">
            Curated Gift Boxes &amp; Scent Discovery
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
            Explore concentrated perfume oils, signature eau de parfums and our Signature Pink Discovery Gift Box — or grow your business with direct bulk supply enquiries.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {config.contact.whatsappDigits && (
              <a
                href={waLink(config.contact.whatsappDigits, 'Hello Ramat Essence Luxe, please share your latest wholesale / bulk price sheet and available gift sets.')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 bg-emerald-500 px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-emerald-600"
              >
                <MessageCircle size={15} /> Request Price Sheet on WhatsApp
              </a>
            )}
            {config.contact.email && (
              <a href={`mailto:${config.contact.email}?subject=${encodeURIComponent('Wholesale & Gift Pricing Enquiry')}`} className="inline-flex items-center gap-2 rounded-full border border-[#dfc584] bg-white px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-ink transition hover:border-gold hover:bg-[#fff8e2]">
                <Mail size={15} /> Email Our Team
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Scent Family Explorer */}
      <section className="border-b border-sand bg-cream">
        <div className="mx-auto max-w-[1360px] px-5 py-14 sm:px-8 lg:px-10 lg:py-16">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">Find Your Scent Mood</p>
            <h2 className="mt-2 font-editorial text-4xl font-bold text-ink sm:text-5xl">Which Scent World Calls to You?</h2>
            <p className="mt-3 text-sm text-stone-600">Choose a mood below to explore matching blends from our live collection — no guesswork, no quizzes to wait on.</p>
          </div>

          <div className="mt-8 flex flex-wrap gap-2.5">
            {families.map((f) => {
              const active = f.name === currentFamily;
              const guide = FAMILY_GUIDE[f.name];
              return (
                <button
                  key={f.name}
                  type="button"
                  onClick={() => setActiveFamily(f.name)}
                  className={`border px-5 py-3 text-left text-xs font-bold transition sm:text-sm ${
                    active ? 'border-gold bg-[#f7bf17] text-ink shadow-sm' : 'border-[#ead7ad] bg-white text-ink hover:border-gold'
                  }`}
                >
                  {f.name} <span className={`ml-1.5 text-[11px] font-normal ${active ? 'text-ink' : 'text-stone-400'}`}>({f.count})</span>
                  {guide ? <span className={`block text-[11px] font-normal ${active ? 'text-ink/80' : 'text-stone-500'}`}>{guide.mood}</span> : null}
                </button>
              );
            })}
          </div>

          {currentFamily && (
            <div className="mt-8 border border-sand bg-paper p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div className="max-w-2xl">
                  <h3 className="font-editorial text-3xl font-bold text-ink">{currentFamily}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600">{familyInfo.blurb}</p>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-gold"><Sparkles size={13} /> Perfect for: {familyInfo.vibe}</p>
                </div>
                <Link to={`/shop?family=${encodeURIComponent(currentFamily)}`} className="inline-flex shrink-0 items-center gap-2 text-xs font-bold uppercase tracking-widest text-ink hover:text-gold">
                  Explore {currentFamily} <ArrowRight size={14} />
                </Link>
              </div>
              {familyProducts.length > 0 && (
                <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-3">
                  {familyProducts.map((p) => <ProductCard key={p.id} product={p} />)}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Ready-to-gift Discovery Boxes */}
      <section className="mx-auto max-w-[1360px] px-5 py-14 sm:px-8 lg:px-10 lg:py-16">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">Ready-to-Gift Editions</p>
            <h2 className="mt-2 font-editorial text-4xl font-bold text-ink sm:text-5xl">Discovery Box &amp; Curated Picks</h2>
          </div>
          <Link to="/shop?category=Discovery%20Sets" className="hidden items-center gap-2 text-xs font-bold uppercase tracking-widest text-ink hover:text-gold sm:inline-flex">
            Shop Gift Sets <ArrowRight size={14} />
          </Link>
        </div>

        {productsLoading ? (
          <ProductGridSkeleton count={4} />
        ) : productsError ? (
          <div className="border border-red-200 bg-red-50 p-8 text-center text-sm text-red-800">{productsError}</div>
        ) : discoverySets.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {discoverySets.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        ) : (
          <p className="text-sm text-stone-500">Discovery boxes are being restocked. Contact us on WhatsApp for current availability.</p>
        )}

        {/* Perks strip */}
        <div className="mt-14 grid gap-5 border border-sand bg-cream p-7 sm:grid-cols-3 sm:p-9">
          <div className="flex items-start gap-3.5">
            <Gift size={22} className="mt-0.5 shrink-0 text-gold" />
            <div>
              <h3 className="font-editorial text-xl font-bold text-ink">Signature Gift Presentation</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">Add one of our white-and-gold braided gift bags to make any order celebration-ready.</p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <PackageCheck size={22} className="mt-0.5 shrink-0 text-gold" />
            <div>
              <h3 className="font-editorial text-xl font-bold text-ink">Try Before You Commit</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">10ml atomizers and oil discovery sets let you sample multiple scent profiles comfortably.</p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <Building2 size={22} className="mt-0.5 shrink-0 text-gold" />
            <div>
              <h3 className="font-editorial text-xl font-bold text-ink">Wholesale &amp; Reseller Support</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">Bulk refill bottles and branded sets available for boutiques, resellers and event planners.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Wholesale form */}
      <section id="wholesale" className="bg-gradient-to-br from-[#fff3c7] via-[#fffaf0] to-white py-16 text-ink border-t border-[#efdfba] scroll-mt-24">
        <div className="mx-auto grid max-w-[1360px] items-start gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:px-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-gold">Direct Bulk Supply</p>
            <h2 className="mt-3 font-editorial text-4xl font-bold sm:text-5xl">Launch or Restock Your Fragrance Boutique</h2>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-stone-600">
              Tell us what you need — bulk concentrated perfume oils, unbranded gift sets, or souvenir bundles for weddings and corporate events. Submit the form and our team will respond with current availability and pricing.
            </p>
            <ul className="mt-7 space-y-3 text-xs font-medium text-stone-700 sm:text-sm">
              <li>• 100ml sealed refill bottles &amp; multi-size gift editions</li>
              <li>• Flexible unit quantities tailored to your order size</li>
              <li>• Nationwide shipping arranged for wholesale buyers</li>
            </ul>
          </div>

          <form onSubmit={submitWholesale} className="rounded-3xl border border-[#e8d199] bg-white p-6 text-ink shadow-sm sm:p-8">
            <h3 className="font-editorial text-2xl font-bold">Request Wholesale Pricing</h3>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-ink sm:col-span-2">
                Your Name or Business Name *
                <input required value={wsForm.name} onChange={(e) => setWsForm({ ...wsForm, name: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#e4d2a4] bg-[#fffdf8] px-3.5 py-3 text-sm text-ink outline-none focus:border-gold focus:bg-white" />
              </label>
              <label className="block text-xs font-semibold text-ink">
                Email Address *
                <input required type="email" value={wsForm.email} onChange={(e) => setWsForm({ ...wsForm, email: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#e4d2a4] bg-[#fffdf8] px-3.5 py-3 text-sm text-ink outline-none focus:border-gold focus:bg-white" />
              </label>
              <label className="block text-xs font-semibold text-ink">
                Phone / WhatsApp
                <input value={wsForm.phone} onChange={(e) => setWsForm({ ...wsForm, phone: e.target.value })} placeholder="080..." className="mt-1.5 w-full rounded-xl border border-[#e4d2a4] bg-[#fffdf8] px-3.5 py-3 text-sm text-ink outline-none focus:border-gold focus:bg-white" />
              </label>
              <label className="block text-xs font-semibold text-ink sm:col-span-2">
                Estimated Units Needed
                <input type="number" min={1} max={100000} value={wsForm.estimatedUnits} onChange={(e) => setWsForm({ ...wsForm, estimatedUnits: Number(e.target.value) })} className="mt-1.5 w-full rounded-xl border border-[#e4d2a4] bg-[#fffdf8] px-3.5 py-3 text-sm text-ink outline-none focus:border-gold focus:bg-white" />
              </label>
              <label className="block text-xs font-semibold text-ink sm:col-span-2">
                What scents or products are you interested in? *
                <textarea required rows={4} minLength={10} value={wsForm.message} onChange={(e) => setWsForm({ ...wsForm, message: e.target.value })} placeholder="E.g. 100ml refill bottles of oud and vanilla blends, plus branded gift bags..." className="mt-1.5 w-full rounded-xl border border-[#e4d2a4] bg-[#fffdf8] px-3.5 py-3 text-sm text-ink outline-none focus:border-gold focus:bg-white" />
              </label>
            </div>
            {wsState.result && (
              <div className={`mt-4 border px-4 py-3 text-xs leading-relaxed ${wsState.result.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-800'}`}>
                {wsState.result.text}
              </div>
            )}
            <button type="submit" disabled={wsState.loading} className="btn-gold mt-6 w-full py-4 text-xs font-bold uppercase tracking-widest">
              {wsState.loading ? 'Submitting Request…' : 'Submit Wholesale Request'}
            </button>
            <p className="mt-3 text-center text-[11px] text-stone-500">Or message us directly on WhatsApp — replies during business hours.</p>
          </form>
        </div>
      </section>
    </div>
  );
};

void formatNgn;
