import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2, CreditCard, Eye, FileText, Loader2, Mail, Package, Phone, Printer, Receipt, RefreshCw, Search, ShieldAlert, X,
} from 'lucide-react';
import type { Order } from '../../lib/types';
import { adminFetch, dateShort, dateTime, money } from '../adminApi';
import { Modal, StatusBadge } from '../components/Modal';
import { ReceiptImage } from '../components/ReceiptImage';
import { InvoiceModal } from '../components/InvoiceModal';
import type { NavigateOptions } from './OverviewTab';

const ORDER_STATUS_OPTIONS = ['pending', 'processing', 'shipped', 'delivered', 'fulfilled', 'cancelled', 'refunded'];

export function payTone(s: string): 'green' | 'amber' | 'red' | 'neutral' | 'blue' {
  if (s === 'paid') return 'green';
  if (s === 'awaiting_verification') return 'amber';
  if (s === 'failed' || s === 'refunded') return 'red';
  return 'neutral';
}

export function ordTone(s: string): 'green' | 'amber' | 'red' | 'neutral' | 'blue' {
  if (s === 'delivered' || s === 'fulfilled') return 'green';
  if (s === 'processing' || s === 'shipped') return 'blue';
  if (s === 'cancelled') return 'red';
  return 'amber';
}

const orderStatusLabel = (s: string) => s === 'processing' ? 'processing (preparing)' : s;

export const OrdersTab: React.FC<{ focus: NavigateOptions | null; onClearFocus: () => void }> = ({ focus, onClearFocus }) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [hasReceiptOnly, setHasReceiptOnly] = useState(false);

  const [detail, setDetail] = useState<Order | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState<string>('');

  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [receiptDoc, setReceiptDoc] = useState<{ title: string; html: string } | null>(null);
  const [receiptDocBusy, setReceiptDocBusy] = useState(false);
  const receiptIframeRef = useRef<HTMLIFrameElement>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{ type: 'verifyNoReceipt' | 'status' | 'refund'; label: string; onConfirm: () => void } | null>(null);

  const loadOrders = async (silent = false) => {
    if (!silent) setLoading(true);
    setErr('');
    try {
      const res = await adminFetch<{ orders: Order[] }>('/api/admin/orders');
      setOrders(res.orders || []);
      return res.orders || [];
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load orders.');
      return [];
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const openDetail = async (orderId: string) => {
    setDetailLoading(true);
    try {
      const res = await adminFetch<{ order: Order }>(`/api/admin/orders/${orderId}`);
      setDetail(res.order);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not open order details.');
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => { loadOrders(); }, []);

  useEffect(() => {
    if (!focus) return;
    if (focus.paymentStatus !== undefined) setPaymentFilter(focus.paymentStatus);
    if (focus.search !== undefined) setSearch(focus.search);
    if (focus.orderId) openDetail(focus.orderId);
    onClearFocus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4500);
  };

  const patchOrder = async (orderId: string, body: Record<string, unknown>, busyKey: string, successText: string) => {
    setActionBusy(busyKey);
    setErr('');
    try {
      await adminFetch(`/api/admin/orders/${orderId}`, { method: 'PATCH', body });
      await loadOrders(true);
      if (detail && detail.id === orderId) {
        const res = await adminFetch<{ order: Order }>(`/api/admin/orders/${orderId}`);
        setDetail(res.order);
      }
      flashNotice(successText);
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update order.');
      return false;
    } finally {
      setActionBusy('');
    }
  };

  const requestVerify = (o: Order) => {
    const rCount = o.receipts ? o.receipts.length : (detail && detail.id === o.id && detail.receipts ? detail.receipts.length : 0);
    if (o.paymentMethod === 'bank_transfer' && rCount === 0) {
      setPendingConfirm({
        type: 'verifyNoReceipt',
        label: `Order ${o.orderNumber} has NO uploaded receipt.`,
        onConfirm: () => {
          setPendingConfirm(null);
          patchOrder(o.id, { paymentStatus: 'paid' }, 'verify-' + o.id, `Order ${o.orderNumber} marked as paid.`);
        },
      });
    } else {
      patchOrder(o.id, { paymentStatus: 'paid' }, 'verify-' + o.id, `Payment verified for ${o.orderNumber}. Confirmation email queued (see Email Logs).`);
    }
  };

  const requestStatusChange = (o: Order, nextStatus: string) => {
    if (nextStatus === o.orderStatus) return;
    if (nextStatus === 'cancelled' || nextStatus === 'refunded') {
      setPendingConfirm({
        type: 'status',
        label: `Change ${o.orderNumber} to "${nextStatus}"? Reserved items (unless already returned) will be restocked once.`,
        onConfirm: () => {
          setPendingConfirm(null);
          patchOrder(o.id, { orderStatus: nextStatus }, 'status-' + o.id, `Order ${o.orderNumber} updated to ${nextStatus}.`);
        },
      });
    } else {
      patchOrder(o.id, { orderStatus: nextStatus }, 'status-' + o.id, `Order ${o.orderNumber} status changed to ${nextStatus}.`);
    }
  };

  const openInvoiceForOrder = async (o: Order) => {
    setActionBusy('inv-' + o.id);
    setErr('');
    try {
      const res = await adminFetch<{ invoice: { id: string } }>('/api/admin/invoices', {
        method: 'POST',
        body: { orderId: o.id },
      });
      setInvoiceId(res.invoice.id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create invoice for order.');
    } finally {
      setActionBusy('');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) return false;
      if (statusFilter !== 'all' && o.orderStatus !== statusFilter) return false;
      if (hasReceiptOnly && (!o.receiptCount || o.receiptCount === 0)) return false;
      if (q && !`${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.customerPhone} ${o.items.map((i) => i.name).join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, search, paymentFilter, statusFilter, hasReceiptOnly]);

  const awaitingCount = orders.filter((o) => o.paymentStatus === 'awaiting_verification').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-3xl font-bold text-ink">Orders &amp; Payment Verification</h2>
          <p className="text-xs text-stone-500">See items, sizes, quantities, phone numbers, delivery addresses and bank transfer receipts before confirming payment.</p>
        </div>
        <button type="button" onClick={() => loadOrders()} className="inline-flex items-center gap-2 border border-[#ddd2be] bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:border-gold">
          <RefreshCw size={14} /> Refresh Orders
        </button>
      </div>

      {notice && <div className="flex items-center justify-between border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"><span>{notice}</span><button type="button" onClick={() => setNotice('')}><X size={14} /></button></div>}
      {err && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{err}</div>}

      {awaitingCount > 0 && paymentFilter !== 'awaiting_verification' && (
        <button
          type="button"
          onClick={() => setPaymentFilter('awaiting_verification')}
          className="flex w-full items-center justify-between gap-4 border border-amber-300 bg-amber-50 px-5 py-3.5 text-left text-xs text-amber-950 hover:bg-amber-100"
        >
          <span><strong>{awaitingCount} customer(s) uploaded bank transfer receipt(s)</strong> and are waiting for payment verification.</span>
          <span className="shrink-0 font-bold text-amber-900">Review now →</span>
        </button>
      )}

      {/* Filter bar */}
      <div className="grid gap-3 border border-sand bg-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order no., customer, phone, product…"
            className="w-full border border-[#e3dac7] py-2.5 pr-3 pl-9 text-xs text-ink outline-none focus:border-gold"
          />
        </div>
        <div className="md:col-span-2">
          <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} aria-label="Filter by payment status" className="w-full border border-[#e3dac7] bg-white px-3 py-2.5 text-xs outline-none focus:border-gold">
            <option value="all">All Payments</option>
            <option value="pending">Unpaid / Pending</option>
            <option value="awaiting_verification">Receipt Uploaded</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by order status" className="w-full border border-[#e3dac7] bg-white px-3 py-2.5 text-xs outline-none focus:border-gold">
            <option value="all">All Order Statuses</option>
            {ORDER_STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-stone-700 md:col-span-3">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={hasReceiptOnly} onChange={(e) => setHasReceiptOnly(e.target.checked)} className="accent-gold" />
            Only with receipts
          </label>
          <span className="ml-auto text-stone-500">{filtered.length} shown</span>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-sm text-stone-500">Loading orders and items…</div>
      ) : filtered.length === 0 ? (
        <div className="border border-sand bg-white p-12 text-center text-sm text-stone-500">
          {orders.length === 0 ? 'No orders have been placed yet.' : 'No orders match these filters.'}
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto border border-sand bg-white lg:block">
            <table className="w-full text-left text-xs">
              <thead className="bg-cream text-[11px] uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer &amp; Address</th>
                  <th className="px-4 py-3">Items &amp; Quantities</th>
                  <th className="px-3 py-3">Total</th>
                  <th className="px-3 py-3">Receipt</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand">
                {filtered.map((o) => (
                  <tr key={o.id} className="align-top transition hover:bg-cream/40">
                    <td className="px-4 py-4">
                      <p className="font-mono font-bold text-ink">{o.orderNumber}</p>
                      <p className="mt-1 text-[11px] text-stone-500">{dateShort(o.createdAt)}</p>
                      <p className="mt-1 text-[11px] font-semibold uppercase text-gold">{o.paymentMethod.replace('_', ' ')}</p>
                    </td>
                    <td className="px-4 py-4 max-w-[220px]">
                      <p className="font-bold text-ink">{o.customerName}</p>
                      <a href={`tel:${o.customerPhone}`} className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline">
                        <Phone size={11} /> {o.customerPhone}
                      </a>
                      <p className="mt-1 text-[11px] break-all text-stone-500">{o.customerEmail}</p>
                      <p className="mt-1 text-[11px] leading-snug text-stone-600">{o.deliveryAddress}{o.city ? `, ${o.city}` : ''}</p>
                    </td>
                    <td className="px-4 py-4 max-w-[240px]">
                      <ul className="space-y-1">
                        {o.items.map((it, i) => (
                          <li key={i} className="text-[11px] leading-snug text-stone-800">
                            <strong className="text-ink">{it.quantity}×</strong> {it.name}
                            {it.size && <span className="ml-1 text-stone-500">({it.size})</span>}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap">
                      <p className="text-sm font-bold text-ink">{money(o.totalNgn)}</p>
                      <p className="text-[10px] text-stone-500">Del: {o.deliveryFeeNgn ? money(o.deliveryFeeNgn) : 'Free'}</p>
                    </td>
                    <td className="px-3 py-4">
                      {o.receipts && o.receipts.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setLightboxSrc(o.receipts![0].url || '')}
                          className="group flex flex-col items-center gap-1"
                          title="View transfer receipt image"
                        >
                          <ReceiptImage src={o.receipts[0].url || ''} alt="Receipt" className="h-14 w-11 border border-gold-soft object-cover shadow-sm transition group-hover:scale-105" />
                          <span className="text-[10px] font-bold text-gold underline">View {o.receipts.length > 1 ? `(${o.receipts.length})` : ''}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-stone-400">No receipt</span>
                      )}
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex flex-col items-start gap-1.5">
                        <StatusBadge tone={payTone(o.paymentStatus)}>{o.paymentStatus.replace('_', ' ')}</StatusBadge>
                        <StatusBadge tone={ordTone(o.orderStatus)}>{o.orderStatus}</StatusBadge>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        <button type="button" onClick={() => openDetail(o.id)} className="inline-flex items-center gap-1 border border-sand bg-cream px-3 py-1.5 text-xs font-semibold text-ink hover:border-gold">
                          <Eye size={12} /> Details
                        </button>
                        {o.paymentStatus !== 'paid' && o.orderStatus !== 'cancelled' && o.orderStatus !== 'refunded' && (
                          <button
                            type="button"
                            disabled={actionBusy === 'verify-' + o.id}
                            onClick={() => requestVerify(o)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold ${o.paymentStatus === 'awaiting_verification' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'border border-sand bg-white text-emerald-700 hover:border-emerald-500'}`}
                          >
                            <CheckCircle2 size={12} /> Verify Paid
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile order cards */}
          <div className="space-y-4 lg:hidden">
            {filtered.map((o) => (
              <div key={o.id} className="border border-sand bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-ink">{o.orderNumber}</span>
                  <span className="text-xs font-bold text-ink">{money(o.totalNgn)}</span>
                </div>
                <div className="mt-2 text-xs font-semibold text-ink">{o.customerName} · <a className="text-emerald-800 underline" href={`tel:${o.customerPhone}`}>{o.customerPhone}</a></div>
                <p className="mt-1 text-[11px] text-stone-500">{o.deliveryAddress}{o.city ? `, ${o.city}` : ''}</p>
                <ul className="mt-2 space-y-0.5 text-xs text-stone-700">
                  {o.items.map((it, i) => <li key={i}>{it.quantity}× {it.name} ({it.size})</li>)}
                </ul>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <StatusBadge tone={payTone(o.paymentStatus)}>{o.paymentStatus}</StatusBadge>
                  <StatusBadge tone={ordTone(o.orderStatus)}>{o.orderStatus}</StatusBadge>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => openDetail(o.id)} className="border border-sand bg-cream px-3 py-2 text-xs font-bold text-ink">Details</button>
                  {o.receipts && o.receipts.length > 0 && (
                    <button type="button" onClick={() => setLightboxSrc(o.receipts![0].url || '')} className="border border-gold-soft bg-amber-50 px-3 py-2 text-xs font-bold text-gold">View Receipt ({o.receipts.length})</button>
                  )}
                  {o.paymentStatus !== 'paid' && o.orderStatus !== 'cancelled' && (
                    <button type="button" disabled={actionBusy === 'verify-' + o.id} onClick={() => requestVerify(o)} className="bg-emerald-600 px-3 py-2 text-xs font-bold text-white">Verify Paid</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Order detail modal */}
      <Modal
        open={Boolean(detail) || detailLoading}
        onClose={() => setDetail(null)}
        title={detail ? `Order ${detail.orderNumber}` : 'Loading Order…'}
        subtitle={detail ? `Placed ${dateTime(detail.createdAt)}` : undefined}
        maxWidth="max-w-5xl"
      >
        {detailLoading && !detail ? (
          <div className="py-16 text-center text-xs text-stone-500">Loading order details…</div>
        ) : detail && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={payTone(detail.paymentStatus)}>Payment: {detail.paymentStatus}</StatusBadge>
              <StatusBadge tone={ordTone(detail.orderStatus)}>Order: {detail.orderStatus}</StatusBadge>
              <StatusBadge tone="dark">{detail.paymentMethod.replace('_', ' ').toUpperCase()}</StatusBadge>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="border border-sand bg-cream p-4 text-xs leading-relaxed">
                <h4 className="font-bold uppercase tracking-wider text-stone-500">Customer &amp; Delivery</h4>
                <p className="mt-2 text-sm font-bold text-ink">{detail.customerName}</p>
                <p className="mt-1 font-semibold text-ink">Phone: <a href={`tel:${detail.customerPhone}`} className="text-emerald-800 underline">{detail.customerPhone}</a></p>
                <p className="text-stone-600">Email: {detail.customerEmail}</p>
                <p className="mt-1 text-stone-700">Address: {detail.deliveryAddress}{detail.city ? `, ${detail.city}` : ''}</p>
                <p className="mt-1 text-stone-600">Zone: {detail.deliveryZone}</p>
                {detail.notes && <p className="mt-2 border-t border-sand pt-2 italic text-stone-600">Note: {detail.notes}</p>}
              </div>

              <div className="border border-sand bg-cream p-4 text-xs">
                <h4 className="font-bold uppercase tracking-wider text-stone-500">Order Actions</h4>
                <div className="mt-3 space-y-2.5">
                  {detail.paymentStatus !== 'paid' && detail.orderStatus !== 'cancelled' && detail.orderStatus !== 'refunded' && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={actionBusy === 'verify-' + detail.id}
                        onClick={() => requestVerify(detail)}
                        className="inline-flex items-center gap-1.5 bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        {actionBusy === 'verify-' + detail.id ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={14} />} Verify Payment (Mark Paid)
                      </button>
                      {detail.paymentStatus === 'awaiting_verification' && (
                        <button
                          type="button"
                          disabled={actionBusy === 'verify-' + detail.id}
                          onClick={() => patchOrder(detail.id, { paymentStatus: 'pending' }, 'verify-' + detail.id, `Receipt marked for review; payment set back to pending for ${detail.orderNumber}.`)}
                          className="border border-sand bg-white px-3 py-2.5 text-xs font-semibold text-stone-700 hover:border-red-300"
                        >
                          Reject Receipt (Unverified)
                        </button>
                      )}
                    </div>
                  )}

                  <label className="block text-xs font-semibold text-stone-700">
                    Fulfillment Status
                    <select
                      value={detail.orderStatus}
                      onChange={(e) => requestStatusChange(detail, e.target.value)}
                      className="mt-1 w-full border border-[#dfd5c3] bg-white px-3 py-2.5 text-xs font-semibold text-ink outline-none focus:border-gold"
                    >
                      {ORDER_STATUS_OPTIONS.map((s) => <option key={s} value={s}>{orderStatusLabel(s)}</option>)}
                    </select>
                  </label>
                  <p className="text-[11px] leading-relaxed text-stone-500">Cancelling or refunding returns this order's reserved items back to stock once.</p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={actionBusy === 'inv-' + detail.id}
                      onClick={() => openInvoiceForOrder(detail)}
                      className="inline-flex items-center gap-1.5 bg-obsidian px-3.5 py-2 text-xs font-bold text-amber hover:bg-[#2a231d]"
                    >
                      <FileText size={13} /> View / Print Invoice
                    </button>
                    <button
                      type="button"
                      disabled={receiptDocBusy}
                      onClick={async () => {
                        if (!detail) return;
                        setReceiptDocBusy(true);
                        try {
                          const res = await adminFetch<{ html: string }>(`/api/admin/orders/${detail.id}/receipt-document`);
                          setReceiptDoc({ title: `Branded Receipt — ${detail.orderNumber}`, html: res.html });
                        } catch (e) {
                          setErr(e instanceof Error ? e.message : 'Could not load receipt.');
                        } finally {
                          setReceiptDocBusy(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 border border-gold bg-cream px-3.5 py-2 text-xs font-bold text-ink hover:bg-gold/20 disabled:opacity-60"
                    >
                      {receiptDocBusy ? <Loader2 size={13} className="animate-spin" /> : <Receipt size={13} />} View / Print Receipt
                    </button>
                    <a
                      href={`https://wa.me/${detail.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hello ${detail.customerName}, regarding your Ramat Essence Luxe order ${detail.orderNumber} (Total ${money(detail.totalNgn)})…`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                    >
                      <Mail size={13} /> WhatsApp Customer
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Items */}
            <div className="border border-sand">
              <h4 className="bg-cream px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-stone-600">Items Ordered</h4>
              <div className="divide-y divide-sand">
                {detail.items.map((it, i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-3 text-xs">
                    {it.imageUrl && <img src={it.imageUrl} alt={it.name} className="h-12 w-10 shrink-0 border border-sand object-cover" />}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-ink">{it.name}</p>
                      <p className="text-stone-500">Size: {it.size || '—'} · Qty: {it.quantity} × {money(it.unitPriceNgn)}</p>
                    </div>
                    <span className="font-bold text-ink">{money(it.lineTotalNgn)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 bg-cream/60 px-4 py-3 text-xs">
                <div className="flex justify-between"><span>Subtotal</span><span>{money(detail.subtotalNgn)}</span></div>
                <div className="flex justify-between"><span>Delivery ({detail.deliveryZone})</span><span>{detail.deliveryFeeNgn ? money(detail.deliveryFeeNgn) : 'Free'}</span></div>
                <div className="flex justify-between border-t border-sand pt-2 text-sm font-bold text-ink"><span>Total</span><span>{money(detail.totalNgn)}</span></div>
              </div>
            </div>

            {/* Receipts gallery */}
            <div className="border border-sand p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-600">Bank Transfer Receipts ({detail.receipts?.length || 0})</h4>
                {detail.receipts && detail.receipts.length > 0 && detail.paymentStatus !== 'paid' && (
                  <button type="button" onClick={() => requestVerify(detail)} className="text-xs font-bold text-emerald-700 underline">
                    Confirm payment from receipt ✓
                  </button>
                )}
              </div>
              {detail.receipts && detail.receipts.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-4">
                  {detail.receipts.map((r) => (
                    <div key={r.id} className="text-center">
                      <button type="button" onClick={() => setLightboxSrc(r.url || '')} className="block">
                        <ReceiptImage src={r.url || ''} alt={r.filename || 'Receipt'} className="h-36 w-28 border border-gold-soft object-cover transition hover:opacity-90" />
                      </button>
                      <p className="mt-1 text-[10px] text-stone-500">{dateTime(r.createdAt)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-stone-500">No transfer receipt has been uploaded for this order yet.</p>
              )}
            </div>

            {/* Timeline */}
            {detail.timeline && detail.timeline.length > 0 && (
              <div className="border border-sand p-4">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-600"><Package size={12} /> Order History</h4>
                <ul className="mt-3 space-y-2 text-xs text-stone-700">
                  {detail.timeline.map((t, i) => (
                    <li key={i} className="flex items-center justify-between gap-4 border-b border-sand/60 pb-1.5 last:border-0">
                      <span className="font-medium">{t.event.replace(/_/g, ' ')}</span>
                      <span className="text-[11px] text-stone-500">{dateTime(t.at)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Lightbox for receipt full image */}
      {lightboxSrc && (
        <div className="fixed inset-0 z-[200] flex flex-col bg-[#14100d]/92 p-4">
          <div className="mx-auto mb-4 flex w-full max-w-4xl items-center justify-between text-white">
            <p className="flex items-center gap-2 text-xs font-semibold"><CreditCard size={15} className="text-amber" /> Bank Transfer Receipt — inspect details before verifying payment</p>
            <button type="button" onClick={() => setLightboxSrc(null)} className="flex items-center gap-1 bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20">
              <X size={16} /> Close
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-auto">
            <ReceiptImage src={lightboxSrc} alt="Full transfer receipt" className="max-h-[82vh] max-w-full object-contain shadow-2xl" />
          </div>
        </div>
      )}

      {/* Explicit confirmation modal — no blind verification */}
      <Modal
        open={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        title="Please Confirm"
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPendingConfirm(null)} className="border border-sand bg-white px-4 py-2 text-xs font-semibold">Cancel</button>
            <button type="button" onClick={() => pendingConfirm?.onConfirm()} className="bg-obsidian px-5 py-2 text-xs font-bold text-amber">Confirm</button>
          </div>
        }
      >
        {pendingConfirm && (
          <div className="flex items-start gap-3 text-xs leading-relaxed text-stone-700">
            <ShieldAlert size={26} className="shrink-0 text-amber-600" />
            <div>
              <p className="font-bold text-ink">{pendingConfirm.label}</p>
              <p className="mt-2">Only confirm payment if you have personally verified that the money arrived in your bank account. Marking an order paid reduces available cash flow protection.</p>
            </div>
          </div>
        )}
      </Modal>

      <InvoiceModal invoiceId={invoiceId} onClose={() => setInvoiceId(null)} />

      <Modal
        open={Boolean(receiptDoc)}
        onClose={() => setReceiptDoc(null)}
        title={receiptDoc?.title || 'Customer Receipt'}
        subtitle="Customer-facing branded receipt — shows PAID in full once payment is confirmed."
        maxWidth="max-w-4xl"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setReceiptDoc(null)} className="border border-sand bg-white px-4 py-2.5 text-xs font-semibold">Close</button>
            <button
              type="button"
              onClick={() => { const w = receiptIframeRef.current?.contentWindow; if (w) { w.focus(); w.print(); } }}
              className="btn-obsidian inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold"
            >
              <Printer size={14} /> Print / Save PDF
            </button>
          </div>
        }
      >
        {receiptDoc && <iframe ref={receiptIframeRef} title="Order Receipt" srcDoc={receiptDoc.html} sandbox="allow-same-origin allow-modals" className="h-[68vh] w-full border border-sand bg-white" />}
      </Modal>
    </div>
  );
};
