import React, { useEffect, useMemo, useState } from 'react';
import { Check, RefreshCw, Trash2, X } from 'lucide-react';
import type { Review } from '../../lib/types';
import { adminFetch, dateTime } from '../adminApi';
import { StatusBadge } from '../components/Modal';

export const ReviewsTab: React.FC = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await adminFetch<{ reviews: Review[] }>('/api/admin/reviews');
      setReviews(res.reviews || []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load reviews.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const setStatus = async (id: string, status: string) => {
    setBusyId(id);
    try {
      await adminFetch(`/api/admin/reviews/${id}`, { method: 'PATCH', body: { status } });
      setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update review.');
    } finally {
      setBusyId('');
    }
  };

  const remove = async (id: string) => {
    setBusyId(id);
    try {
      await adminFetch(`/api/admin/reviews/${id}`, { method: 'DELETE' });
      setReviews((prev) => prev.filter((r) => r.id !== id));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not delete review.');
    } finally {
      setBusyId('');
    }
  };

  const counts = useMemo(() => ({
    all: reviews.length,
    pending: reviews.filter((r) => r.status === 'pending').length,
    approved: reviews.filter((r) => r.status === 'approved').length,
    rejected: reviews.filter((r) => r.status === 'rejected').length,
  }), [reviews]);

  const visible = filter === 'all' ? reviews : reviews.filter((r) => r.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-3xl font-bold text-ink">Reviews Moderation</h2>
          <p className="text-xs text-stone-500">Only approved reviews appear on product pages and in rating averages. Verified Purchase badges are earned by real paid orders.</p>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-2 border border-[#ddd2be] bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:border-gold">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {err && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{err}</div>}

      <div className="flex flex-wrap gap-2">
        {['all', 'pending', 'approved', 'rejected'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`px-4 py-2 text-xs font-bold capitalize transition ${filter === s ? 'bg-obsidian text-amber' : 'border border-sand bg-white text-stone-700 hover:border-gold'}`}
          >
            {s} ({counts[s as keyof typeof counts]})
          </button>
        ))}
      </div>

      {loading ? (
        <p className="py-16 text-center text-xs text-stone-500">Loading reviews…</p>
      ) : visible.length === 0 ? (
        <div className="border border-sand bg-white p-12 text-center text-sm text-stone-500">No reviews in this category.</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((r) => (
            <article key={r.id} className="flex flex-col border border-sand bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-gold">{'★'.repeat(r.rating)}<span className="text-stone-200">{'★'.repeat(5 - r.rating)}</span></span>
                <StatusBadge tone={r.status === 'approved' ? 'green' : r.status === 'pending' ? 'amber' : 'red'}>{r.status}</StatusBadge>
              </div>
              <p className="mt-3 text-xs font-semibold text-stone-500">Product: <span className="text-ink">{r.productName}</span></p>
              {r.title && <h3 className="mt-2 font-editorial text-xl font-bold text-ink">{r.title}</h3>}
              <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-stone-700">{r.body}</p>
              <div className="mt-4 border-t border-sand pt-3 text-[11px] text-stone-500">
                <p className="font-bold text-ink">{r.customerName} {r.location ? `· ${r.location}` : ''}</p>
                <p>{r.customerEmail} · {dateTime(r.createdAt)}</p>
                {r.verifiedPurchase && <p className="mt-1 font-semibold text-emerald-700">✓ Verified Purchase</p>}
              </div>
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                {r.status !== 'approved' && (
                  <button type="button" disabled={busyId === r.id} onClick={() => setStatus(r.id, 'approved')} className="inline-flex items-center gap-1 bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700">
                    <Check size={12} /> Approve
                  </button>
                )}
                {r.status !== 'rejected' && (
                  <button type="button" disabled={busyId === r.id} onClick={() => setStatus(r.id, 'rejected')} className="inline-flex items-center gap-1 border border-sand bg-cream px-3 py-2 text-xs font-semibold text-stone-700">
                    <X size={12} /> Reject
                  </button>
                )}
                <button type="button" disabled={busyId === r.id} onClick={() => remove(r.id)} className="ml-auto p-2 text-red-500 hover:bg-red-50" title="Delete review">
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
