import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MessageSquare, Star } from 'lucide-react';
import type { Review } from '../lib/types';
import { apiFetch, formatDateNice } from '../lib/api';
import { Link } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';
import { Stars } from '../components/Stars';
import { WhatsAppGallery } from '../components/WhatsAppGallery';
import { CacBadge } from '../components/CacBadge';
import { SelectDropdown } from '../components/SelectDropdown';

interface ReviewsApiResponse {
  reviews: Review[];
  summary: { count: number; average: number | null; distribution: Record<number, number> };
}

export const ReviewsPage: React.FC = () => {
  const { products, user, config } = useStore();
  usePageMeta('Customer Reviews — Ramat Essence Luxe', 'See real WhatsApp customer feedback screenshots and honest written reviews of Ramat Essence Luxe perfumes and perfume oils.');
  const [data, setData] = useState<ReviewsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ratingFilter, setRatingFilter] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ productId: '', customerName: '', customerEmail: '', rating: 5, title: '', location: '', body: '' });
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (user) setForm((prev) => ({ ...prev, customerName: prev.customerName || user.fullName || '', customerEmail: prev.customerEmail || user.email || '' }));
  }, [user]);

  const load = () => {
    setLoading(true);
    setError('');
    apiFetch<ReviewsApiResponse>('/api/reviews')
      .then((res) => setData(res))
      .catch((err) => setError(err.message || 'Could not load reviews.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const reviews = useMemo(() => {
    const list = data?.reviews || [];
    return ratingFilter ? list.filter((r) => r.rating === ratingFilter) : list;
  }, [data, ratingFilter]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/reviews', {
        method: 'POST',
        body: {
          productId: form.productId || undefined,
          customerName: form.customerName,
          customerEmail: form.customerEmail,
          rating: form.rating,
          title: form.title,
          location: form.location,
          body: form.body,
        },
      });
      setFeedback({ ok: true, text: res.message || 'Thank you! Your review has been submitted for approval.' });
      setForm((prev) => ({ ...prev, title: '', body: '' }));
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Could not submit your review.' });
    } finally {
      setSending(false);
    }
  };

  const count = data?.summary.count || 0;
  const avg = data?.summary.average || 0;
  const dist = data?.summary.distribution || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  return (
    <div>
      <section className="bg-gradient-to-br from-[#fff4cf] via-[#fffaf0] to-white text-ink border-b border-[#efdfba] px-4 py-14 text-center sm:px-8 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">Real Customer Stories</p>
        <h1 className="mt-4 font-editorial text-4xl font-bold text-ink sm:text-6xl">The Ramat Community</h1>
        <p className="mx-auto mt-4 max-w-2xl text-xs leading-relaxed text-stone-600 sm:text-sm">
          Straight from our customers’ WhatsApp chats and moderated reviews on this website. Real opinions from real buyers — never fabricated.
        </p>
        <div className="mt-6 flex justify-center"><CacBadge tone="white" /></div>
      </section>

      {/* WhatsApp Customer Feedback Gallery — standalone from DB review counts */}
      <section className="mx-auto max-w-[1360px] px-5 pt-12 pb-6 sm:px-8 sm:pt-16 lg:px-10" aria-label="WhatsApp Customer Feedback Gallery">
        <WhatsAppGallery layout="full" />
      </section>

      <div className="mx-auto max-w-[1360px] px-5 py-10 sm:px-8 lg:px-10">
        <div className="mb-8 border-t border-sand pt-10 text-center sm:text-left">
          <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-gold">Website Reviews</p>
          <h2 className="mt-2 font-editorial text-3xl font-bold text-ink sm:text-4xl">Written Reviews Submitted on Our Website</h2>
          <p className="mt-1 text-xs text-stone-500 sm:text-sm">These ratings and counts come only from approved website reviews — WhatsApp screenshots above are shown separately and never added to averages.</p>
        </div>
        {loading ? (
          <p className="py-10 text-center text-sm text-stone-500">Loading customer reviews…</p>
        ) : error ? (
          <div className="border border-red-200 bg-red-50 p-8 text-center">
            <p className="text-sm font-medium text-red-800">{error}</p>
            <button type="button" onClick={load} className="btn-obsidian mt-4 px-5 py-2.5 text-xs font-bold uppercase tracking-wider">Retry</button>
          </div>
        ) : (
          <>
            {/* Honest summary block */}
            <div className="grid items-center gap-8 border border-sand bg-cream p-7 sm:p-10 md:grid-cols-3">
              <div className="text-center md:border-r md:border-sand">
                {count > 0 ? (
                  <>
                    <div className="font-editorial text-6xl font-bold text-ink">{avg.toFixed(1)}</div>
                    <div className="mt-2 flex justify-center"><Stars rating={avg} size={20} /></div>
                    <p className="mt-2 text-xs font-medium text-stone-600">Based on {count} approved {count === 1 ? 'review' : 'reviews'}</p>
                  </>
                ) : (
                  <>
                    <MessageSquare size={38} className="mx-auto text-gold" />
                    <p className="mt-3 font-editorial text-2xl font-bold text-ink">Fresh Pages</p>
                    <p className="mt-1 text-xs text-stone-600">No published reviews yet</p>
                  </>
                )}
              </div>

              <div className="md:col-span-2 md:pl-6">
                {count > 0 ? (
                  <div className="space-y-2">
                    {[5, 4, 3, 2, 1].map((stars) => {
                      const n = Number(dist[stars] || 0);
                      const pct = count > 0 ? Math.round((n / count) * 100) : 0;
                      return (
                        <button key={stars} type="button" onClick={() => setRatingFilter(ratingFilter === stars ? 0 : stars)} className="flex w-full items-center gap-3 text-left text-xs text-stone-700 hover:text-gold">
                          <span className="w-12 shrink-0 font-semibold">{stars} star</span>
                          <div className="h-2 flex-1 bg-sand">
                            <div className="h-full bg-gold transition-all" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="w-8 text-right">{n}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed text-stone-600">
                    We believe trust is earned one order at a time. Purchased a fragrance from Ramat Essence Luxe? Share your honest experience below — your review will appear here once approved by our team.
                  </p>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => setFormOpen((v) => !v)} className="btn-gold px-6 py-3 text-xs font-bold uppercase tracking-widest">
                    {formOpen ? 'Close Form' : 'Write a Review'}
                  </button>
                  {ratingFilter > 0 && (
                    <button type="button" onClick={() => setRatingFilter(0)} className="text-xs font-semibold text-stone-600 underline underline-offset-2">
                      Clear {ratingFilter}-star filter
                    </button>
                  )}
                </div>
              </div>
            </div>

            {feedback && (
              <div className={`mt-6 border px-5 py-4 text-sm ${feedback.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-800'}`}>
                {feedback.text}
              </div>
            )}

            {formOpen && (
              <form onSubmit={submitReview} className="mt-6 border border-gold-soft/60 bg-cream p-6 sm:p-8">
                <h2 className="font-editorial text-2xl font-bold text-ink">Share Your Ramat Essence Luxe Experience</h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="block text-xs font-semibold text-ink">
                    <span className="block">Which fragrance is your review about?</span>
                    <SelectDropdown
                      variant="field"
                      ariaLabel="Fragrance for review"
                      value={form.productId}
                      onChange={(v) => setForm({ ...form, productId: v })}
                      options={[
                        { value: '', label: 'General Ramat Essence Luxe shopping experience' },
                        ...products.map((p) => ({ value: p.id, label: p.name })),
                      ]}
                    />
                  </div>
                  <label className="block text-xs font-semibold text-ink">
                    Your Rating
                    <div className="mt-2 flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} type="button" onClick={() => setForm({ ...form, rating: n })} aria-label={`${n} stars`} className="p-1">
                          <Star size={24} className={form.rating >= n ? 'fill-amber text-amber' : 'text-stone-300'} />
                        </button>
                      ))}
                    </div>
                  </label>
                  <label className="block text-xs font-semibold text-ink">
                    Your Name *
                    <input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-gold" />
                  </label>
                  <label className="block text-xs font-semibold text-ink">
                    Email (private — never displayed) *
                    <input required type="email" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-gold" />
                  </label>
                  <label className="block text-xs font-semibold text-ink">
                    Location (e.g. Lagos, Abuja — optional)
                    <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-gold" />
                  </label>
                  <label className="block text-xs font-semibold text-ink">
                    Headline (optional)
                    <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-gold" />
                  </label>
                </div>
                <label className="mt-4 block text-xs font-semibold text-ink">
                  Your Review *
                  <textarea required minLength={5} rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-gold" />
                </label>
                <button type="submit" disabled={sending} className="btn-obsidian mt-5 px-8 py-3.5 text-xs font-bold uppercase tracking-widest">
                  {sending ? 'Sending…' : 'Submit for Approval'}
                </button>
              </form>
            )}

            <div className="mt-10">
              {reviews.length === 0 ? (
                <div className="border border-sand bg-paper py-14 text-center">
                  <p className="font-editorial text-2xl font-bold text-ink">
                    {count > 0 ? 'No reviews in this star category yet' : 'No published reviews yet — be the first!'}
                  </p>
                  <p className="mt-2 text-sm text-stone-500">Reviews from our customers appear here as soon as they are approved.</p>
                  <Link to="/shop" className="mt-6 inline-block text-xs font-bold uppercase tracking-widest text-gold underline underline-offset-4">Explore Our Fragrances</Link>
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {reviews.map((r) => (
                    <article key={r.id} className="flex flex-col border border-sand bg-white p-6 shadow-[0_4px_16px_rgba(20,16,13,0.03)]">
                      <div className="flex items-center justify-between">
                        <Stars rating={r.rating} size={15} />
                        <span className="text-[11px] text-stone-400">{formatDateNice(r.createdAt)}</span>
                      </div>
                      {r.title && <h3 className="mt-3 font-editorial text-xl font-bold text-ink">{r.title}</h3>}
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-stone-700">{r.body}</p>
                      <div className="mt-auto pt-5">
                        <p className="text-xs font-bold text-ink">{r.customerName}{r.location ? ` · ${r.location}` : ''}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          {r.productSlug ? (
                            <Link to={`/product/${encodeURIComponent(r.productSlug)}`} className="text-[11px] font-medium text-gold hover:underline">
                              {r.productName}
                            </Link>
                          ) : (
                            <span className="text-[11px] text-stone-500">{r.productName}</span>
                          )}
                          {r.verifiedPurchase && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                              <CheckCircle2 size={11} /> Verified Purchase
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
