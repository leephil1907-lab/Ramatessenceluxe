import React, { useEffect, useState } from 'react';
import {
  AlertTriangle, ArrowRight, CheckCircle2, CreditCard, MailWarning, Package, Plus, RefreshCw, ShoppingCart, Star, Users,
} from 'lucide-react';
import type { AdminOverview } from '../../lib/types';
import { adminFetch, dateTime, money } from '../adminApi';
import { StatusBadge } from '../components/Modal';

export type AdminTab = 'overview' | 'orders' | 'products' | 'reviews' | 'inbox' | 'marketing' | 'invoices' | 'settings';
export interface NavigateOptions {
  openProductId?: string;
  newProduct?: boolean;
  search?: string;
  paymentStatus?: string;
  orderId?: string;
  orderRef?: string;
}

export const OverviewTab: React.FC<{
  onNavigate: (tab: AdminTab, opts?: NavigateOptions) => void;
  onOverviewLoaded?: (ov: AdminOverview) => void;
}> = ({ onNavigate, onOverviewLoaded }) => {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = () => {
    setLoading(true);
    setErr('');
    adminFetch<AdminOverview>('/api/admin/overview')
      .then((ov) => { setData(ov); onOverviewLoaded?.(ov); })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Could not load dashboard data.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const approveQuick = async (id: string) => {
    try {
      await adminFetch(`/api/admin/reviews/${id}`, { method: 'PATCH', body: { status: 'approved' } });
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not approve review.');
    }
  };

  if (loading && !data) {
    return <div className="py-20 text-center text-sm text-stone-500">Loading live store metrics from PostgreSQL…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-3xl font-bold text-ink">Store Overview</h2>
          <p className="text-xs text-stone-500">Every number below is calculated live from PostgreSQL orders, products and reviews.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={load} className="inline-flex items-center gap-2 border border-[#ddd2be] bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:border-gold">
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" onClick={() => onNavigate('products', { newProduct: true })} className="inline-flex items-center gap-2 bg-obsidian px-4 py-2.5 text-xs font-bold text-amber hover:bg-[#2a231d]">
            <Plus size={14} /> Add Product
          </button>
        </div>
      </div>

      {err && <div className="border border-red-200 bg-red-50 p-4 text-xs text-red-800">{err}</div>}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <button type="button" onClick={() => onNavigate('orders')} className="border border-sand bg-white p-5 text-left transition hover:border-gold hover:shadow-md">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                Confirmed Revenue <CreditCard size={18} className="text-gold" />
              </div>
              <div className="mt-3 text-3xl font-bold text-ink">{money(data.stats.revenuePaidNgn)}</div>
              <p className="mt-1 text-[11px] text-stone-500">From {data.stats.paidOrdersCount} paid order(s)</p>
            </button>

            <button type="button" onClick={() => onNavigate('orders', { paymentStatus: 'awaiting_verification' })} className="border border-sand bg-white p-5 text-left transition hover:border-gold hover:shadow-md">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                Payment Action Needed <ShoppingCart size={18} className="text-amber-600" />
              </div>
              <div className="mt-3 text-3xl font-bold text-ink">{data.stats.awaitingActionOrders}</div>
              <p className="mt-1 text-[11px] text-amber-800 font-medium">Awaiting payment / verification</p>
            </button>

            <button type="button" onClick={() => onNavigate('products')} className="border border-sand bg-white p-5 text-left transition hover:border-gold hover:shadow-md">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                Live Products <Package size={18} className="text-emerald-700" />
              </div>
              <div className="mt-3 text-3xl font-bold text-ink">{data.stats.productsActive} <span className="text-base font-normal text-stone-400">/ {data.stats.productsTotal}</span></div>
              <p className="mt-1 text-[11px] text-stone-500">Active on storefront · click to manage</p>
            </button>

            <button type="button" onClick={() => onNavigate('reviews')} className="border border-sand bg-white p-5 text-left transition hover:border-gold hover:shadow-md">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                Reviews Pending <Star size={18} className="text-gold" />
              </div>
              <div className="mt-3 text-3xl font-bold text-ink">{data.stats.reviewsPending}</div>
              <p className="mt-1 text-[11px] text-stone-500">Moderation queue (no auto-fakes)</p>
            </button>
          </div>

          {/* Integrations truth panel */}
          <div className="border border-sand bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-editorial text-2xl font-bold text-ink">Integrations &amp; Live Store Capabilities</h3>
              <button type="button" onClick={() => onNavigate('settings')} className="text-xs font-semibold text-gold hover:underline">Manage Settings →</button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className={`flex items-start gap-3 border p-4 ${data.integrations.paystackConfigured ? 'border-emerald-200 bg-emerald-50/50' : 'border-sand bg-cream'}`}>
                <CreditCard size={20} className={data.integrations.paystackConfigured ? 'text-emerald-700' : 'text-stone-400'} />
                <div>
                  <p className="text-xs font-bold text-ink">Paystack Online Payments: {data.integrations.paystackConfigured ? 'Secret key configured' : 'Not active on server'}</p>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600">
                    {data.integrations.paystackConfigured
                      ? 'PAYSTACK_SECRET_KEY is present. Make sure Public Key is also entered in Store Settings -> Payments to enable card checkout.'
                      : 'Set PAYSTACK_SECRET_KEY in Render Environment and your Public Key in Settings -> Payments to offer online card payments.'}
                  </p>
                </div>
              </div>
              <div className={`flex items-start gap-3 border p-4 ${data.integrations.emailConfigured ? 'border-emerald-200 bg-emerald-50/50' : 'border-amber-200 bg-amber-50/50'}`}>
                <MailWarning size={20} className={data.integrations.emailConfigured ? 'text-emerald-700' : 'text-amber-700'} />
                <div>
                  <p className="text-xs font-bold text-ink">Email Sending (Resend): {data.integrations.emailConfigured ? 'Connected' : 'Not configured'}</p>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600">
                    {data.integrations.emailConfigured
                      ? 'Emails are sent via Resend and every delivery attempt is recorded in your Email Logs.'
                      : 'Set RESEND_API_KEY on Render to send emails. Until then, campaigns/emails are honestly logged as skipped — never reported as sent.'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-3">
            <div className="border border-sand bg-white xl:col-span-2">
              <div className="flex items-center justify-between border-b border-sand px-5 py-4">
                <h3 className="font-editorial text-2xl font-bold text-ink">Recent Orders</h3>
                <button type="button" onClick={() => onNavigate('orders')} className="inline-flex items-center gap-1 text-xs font-bold text-gold hover:underline">
                  View all {data.stats.ordersTotal} <ArrowRight size={12} />
                </button>
              </div>
              {data.recentOrders.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-stone-500">No orders have been placed yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-cream text-[11px] uppercase tracking-wider text-stone-500">
                      <tr><th className="px-5 py-3">Order</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3"></th></tr>
                    </thead>
                    <tbody className="divide-y divide-sand">
                      {data.recentOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-cream/50">
                          <td className="px-5 py-3 font-mono font-semibold text-ink">{o.orderNumber}</td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-ink">{o.customerName}</div>
                            <div className="text-[11px] text-stone-500">{o.customerPhone}</div>
                          </td>
                          <td className="px-4 py-3 font-bold text-ink">{money(o.totalNgn)}</td>
                          <td className="px-4 py-3">
                            <StatusBadge tone={o.paymentStatus === 'paid' ? 'green' : o.paymentStatus === 'awaiting_verification' ? 'amber' : 'neutral'}>
                              {o.paymentStatus}
                            </StatusBadge>
                          </td>
                          <td className="px-4 py-3">
                            <button type="button" onClick={() => onNavigate('orders', { orderId: o.id })} className="font-bold text-gold hover:underline">Open</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="space-y-6">
              <div className="border border-sand bg-white">
                <div className="border-b border-sand px-5 py-4">
                  <h3 className="font-editorial text-xl font-bold text-ink">Low Stock Alerts</h3>
                </div>
                {data.lowStock.length === 0 ? (
                  <p className="px-5 py-6 text-xs text-stone-500">All active product sizes have healthy stock (&gt;3 units).</p>
                ) : (
                  <ul className="divide-y divide-sand">
                    {data.lowStock.slice(0, 6).map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-ink">{item.productName}</p>
                          <p className="text-[11px] text-stone-500">Size: {item.size}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge tone={item.stock === 0 ? 'red' : 'amber'}>{item.stock} left</StatusBadge>
                          <button type="button" onClick={() => onNavigate('products', { openProductId: item.productId })} className="text-xs font-bold text-gold hover:underline">Edit</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border border-sand bg-white">
                <div className="flex items-center justify-between border-b border-sand px-5 py-4">
                  <h3 className="font-editorial text-xl font-bold text-ink">Latest Reviews</h3>
                  <button type="button" onClick={() => onNavigate('inbox')} className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-gold">
                    <Users size={12} /> Inbox
                  </button>
                </div>
                {data.recentReviews.length === 0 ? (
                  <p className="px-5 py-6 text-xs text-stone-500">No customer reviews submitted yet.</p>
                ) : (
                  <ul className="divide-y divide-sand">
                    {data.recentReviews.slice(0, 3).map((r) => (
                      <li key={r.id} className="px-5 py-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-ink">{r.customerName} · {'★'.repeat(r.rating)}</span>
                          {r.status === 'pending' ? (
                            <button type="button" onClick={() => approveQuick(r.id)} className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline">
                              <CheckCircle2 size={12} /> Approve
                            </button>
                          ) : (
                            <StatusBadge tone={r.status === 'approved' ? 'green' : 'neutral'}>{r.status}</StatusBadge>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-stone-600">{r.body}</p>
                        <p className="mt-1 text-[10px] text-stone-400">{r.productName} · {dateTime(r.createdAt)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex items-center justify-between border border-sand bg-cream p-4">
              <div>
                <p className="text-xs font-semibold text-stone-600">Newsletter Subscribers</p>
                <p className="mt-1 text-2xl font-bold text-ink">{data.stats.subscribersActive}</p>
              </div>
              <button type="button" onClick={() => onNavigate('marketing')} className="text-xs font-bold text-gold hover:underline">Manage →</button>
            </div>
            <div className="flex items-center justify-between border border-sand bg-cream p-4">
              <div>
                <p className="text-xs font-semibold text-stone-600">Unread Contact Messages</p>
                <p className="mt-1 text-2xl font-bold text-ink">{data.stats.messagesUnread}</p>
              </div>
              <button type="button" onClick={() => onNavigate('inbox')} className="text-xs font-bold text-gold hover:underline">Inbox →</button>
            </div>
            <div className="flex items-center justify-between border border-sand bg-cream p-4">
              <div>
                <p className="text-xs font-semibold text-stone-600">New Wholesale Enquiries</p>
                <p className="mt-1 text-2xl font-bold text-ink">{data.stats.wholesaleUnread}</p>
              </div>
              <button type="button" onClick={() => onNavigate('inbox')} className="text-xs font-bold text-gold hover:underline">View →</button>
            </div>
          </div>

          {data.stats.wholesaleTotal > 0 && data.stats.wholesaleUnread === 0 && null}
          {data.stats.ordersTotal > 0 && (
            <p className="flex items-center gap-2 text-[11px] text-stone-500">
              <AlertTriangle size={12} className="text-gold" /> Remember: items are reserved at checkout (stock deducted when order is placed and returned only if cancelled or refunded).
            </p>
          )}
        </>
      )}
    </div>
  );
};
