import React, { useCallback, useEffect, useRef, useState } from 'react';
import { trackConfirmedPurchase } from '../lib/analytics';
import { CheckCircle2, Clock, Copy, CreditCard, FileText, Loader2, MessageCircle, PackageSearch, Printer, Receipt, Upload, X } from 'lucide-react';
import type { Order } from '../lib/types';
import {
  apiFetch, formatDateNice, formatNgn, getRememberedOrderToken, recallPendingOrderNumber, rememberOrderToken,
} from '../lib/api';
import { Link, useQueryParams, waLink } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';
import { computeDeliveryFee } from '../lib/pricing';
import { Modal } from '../admin/components/Modal';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  awaiting_verification: 'Payment Verification In Progress',
  paid: 'Paid & Confirmed',
  failed: 'Payment Failed / Rejected',
  refunded: 'Refunded',
  processing: 'Being Prepared',
  shipped: 'Shipped / In Transit',
  delivered: 'Delivered',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
};

const EVENT_LABELS: Record<string, string> = {
  order_placed: 'Order placed and items reserved',
  payment_verified: 'Payment confirmed',
  admin_payment_verified: 'Payment verified by our team',
  paystack_verified: 'Online payment verified via Paystack',
  paystack_webhook_paid: 'Online payment confirmed via Paystack webhook',
  receipt_uploaded: 'Bank transfer receipt uploaded',
  status_updated: 'Order status updated',
  order_cancelled: 'Order cancelled',
};

export const OrderSuccessPage: React.FC<{ isCallback?: boolean }> = ({ isCallback = false }) => {
  const { config, clearCart } = useStore();
  usePageMeta(isCallback ? 'Confirming Payment — Ramat Essence Luxe' : 'Order Status & Tracking — Ramat Essence Luxe');
  const qp = useQueryParams();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [lookupInput, setLookupInput] = useState({ orderNumber: qp.get('order') || '', email: '' });
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [docView, setDocView] = useState<{ kind: 'receipt' | 'invoice'; title: string; number: string; paymentStatus: string; html: string } | null>(null);
  const [docLoading, setDocLoading] = useState('');
  const [docErr, setDocErr] = useState('');
  const docIframeRef = useRef<HTMLIFrameElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState('');

  const loadOrderWithToken = useCallback(async (orderNumber: string, tokenParam?: string) => {
    setLoading(true);
    setErr('');
    try {
      const token = tokenParam || qp.get('token') || getRememberedOrderToken(orderNumber);
      if (token) {
        const r = await apiFetch<{ order: Order }>(`/api/orders?order=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(token)}`);
        setOrder(r.order);
        return;
      }
      // Fallback to logged-in session via server endpoint list
      try {
        const authTok = localStorage.getItem('rel_token') || '';
        if (authTok) {
          const r = await apiFetch<{ orders: Order[] }>('/api/orders/me', { token: authTok });
          const found = (r.orders || []).find((o) => o.orderNumber.toUpperCase() === orderNumber.toUpperCase());
          if (found) {
            setOrder(found);
            return;
          }
        }
      } catch (_) { /* fall through */ }
      throw new Error('For your privacy, use the secure link from checkout or find your order below with your order number and email.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load order.');
      setOrder(null);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (order && order.paymentStatus === 'paid') {
      trackConfirmedPurchase({
        orderNumber: order.orderNumber,
        paymentStatus: order.paymentStatus,
        totalNgn: order.totalNgn,
        items: (order.items || []).map((it) => ({
          productId: it.productId,
          name: it.name,
          unitPriceNgn: it.unitPriceNgn,
          quantity: it.quantity,
        })),
      });
    }
  }, [order?.orderNumber, order?.paymentStatus]);

  useEffect(() => {
    if (isCallback) {
      runPaystackVerification();
    } else {
      const orderNum = qp.get('order') || '';
      if (orderNum) loadOrderWithToken(orderNum, qp.get('token') || undefined);
      else setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCallback, qp.get('order')]);

  const runPaystackVerification = async () => {
    const reference = qp.get('reference') || qp.get('trxref') || '';
    if (!reference) {
      setErr('No payment reference was provided by Paystack.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const knownOrder = recallPendingOrderNumber(reference) || reference;
      const token = getRememberedOrderToken(knownOrder);
      const res = await apiFetch<{ ok: boolean; status: string; order: Order }>('/api/payments/paystack/verify', {
        method: 'POST',
        token: localStorage.getItem('rel_token') || undefined,
        body: { reference, token: token || undefined },
      });
      setOrder(res.order);
      if (token) rememberOrderToken(res.order.orderNumber, token);
      clearCart();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'We could not confirm your payment yet.');
    } finally {
      setLoading(false);
    }
  };

  const runLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookingUp(true);
    setErr('');
    try {
      const r = await apiFetch<{ order: Order }>('/api/orders/lookup', {
        method: 'POST',
        body: { orderNumber: lookupInput.orderNumber.trim(), email: lookupInput.email.trim() },
      });
      setOrder(r.order);
      setLookupEmail(lookupInput.email.trim());
      // Retrieve full timeline/details via stored token if available
      const savedTok = getRememberedOrderToken(r.order.orderNumber);
      if (savedTok) loadOrderWithToken(r.order.orderNumber, savedTok);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not find that order.');
    } finally {
      setLookingUp(false);
    }
  };

  const pickFile = (file: File | null) => {
    setUploadMsg(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      setUploadMsg({ ok: false, text: 'Please choose a photo smaller than 4.5 MB.' });
      return;
    }
    if (!file.type.startsWith('image/')) {
      setUploadMsg({ ok: false, text: 'Please upload an image of your transfer receipt (JPG, PNG or WebP).' });
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const uploadReceipt = async () => {
    if (!order || !selectedFile) return;
    setUploading(true);
    setUploadMsg(null);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read the selected file.'));
        reader.readAsDataURL(selectedFile);
      });
      const token = getRememberedOrderToken(order.orderNumber) || qp.get('token') || undefined;
      const res = await apiFetch<{ ok: boolean; order: Order }>(`/api/orders/${encodeURIComponent(order.orderNumber)}/receipt`, {
        method: 'POST',
        body: { data: base64, filename: selectedFile.name, token },
      });
      const stored = getRememberedOrderToken(order.orderNumber) || token;
      if (stored) {
        const fresh = await apiFetch<{ order: Order }>(`/api/orders?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(stored)}`);
        setOrder(fresh.order);
      } else {
        setOrder(res.order);
      }
      setSelectedFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
      setUploadMsg({ ok: true, text: 'Receipt uploaded successfully! Our team is now reviewing your payment and will update your order shortly.' });
    } catch (err) {
      setUploadMsg({ ok: false, text: err instanceof Error ? err.message : 'Could not upload receipt.' });
    } finally {
      setUploading(false);
    }
  };

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(''), 1800);
    }).catch(() => {});
  };

  const openDocument = async (kind: 'receipt' | 'invoice') => {
    if (!order) return;
    setDocLoading(kind);
    setDocErr('');
    try {
      const token = qp.get('token') || getRememberedOrderToken(order.orderNumber) || '';
      const email = lookupEmail || order.customerEmail || '';
      const params = new URLSearchParams();
      if (token) params.set('token', token);
      if (email) params.set('email', email);
      const slug = kind === 'receipt' ? 'receipt-document' : 'invoice-document';
      const res = await apiFetch<{ ok: boolean; number: string; paymentStatus: string; html: string }>(
        `/api/orders/${encodeURIComponent(order.orderNumber)}/${slug}?${params.toString()}`,
        { token: localStorage.getItem('rel_token') || undefined }
      );
      const niceTitle = kind === 'receipt'
        ? (res.paymentStatus === 'paid' ? `Official Paid Receipt (PAID) — ${res.number}` : `Order Receipt — ${res.number}`)
        : `Invoice — ${res.number}`;
      setDocView({ kind, title: niceTitle, number: res.number, paymentStatus: res.paymentStatus, html: res.html });
    } catch (err) {
      setDocErr(err instanceof Error ? err.message : 'Could not open your document.');
    } finally {
      setDocLoading('');
    }
  };

  const payUrlWa = order ? (() => {
    try {
      const saved = sessionStorage.getItem(`rel_wa_${order.orderNumber}`);
      if (saved) return saved;
    } catch (_) { /* ignore */ }
    return waLink(config.contact.whatsappDigits, `Hello Ramat Essence Luxe, I placed order ${order.orderNumber} (Total: ${formatNgn(order.totalNgn)}). I would like to complete payment.`);
  })() : '';

  const needsPayment = order && order.paymentStatus !== 'paid' && order.orderStatus !== 'cancelled' && order.paymentStatus !== 'refunded';
  const showBankDetails = order && needsPayment && order.paymentMethod !== 'paystack' && Boolean(config.payments.bankName && config.payments.accountNumber);

  return (
    <div className="bg-cream px-5 py-12 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-4xl">
        {loading ? (
          <div className="border border-sand bg-paper px-6 py-24 text-center">
            <Loader2 size={34} className="mx-auto animate-spin text-gold" />
            <p className="mt-4 text-sm font-semibold text-ink">{isCallback ? 'Confirming your payment with Paystack…' : 'Loading your order…'}</p>
            <p className="mt-1 text-xs text-stone-500">Please do not close this page.</p>
          </div>
        ) : (
          <>
            {isCallback && err && !order && (
              <div className="border border-red-200 bg-paper p-8 text-center sm:p-12">
                <CreditCard size={38} className="mx-auto text-red-500" />
                <h1 className="mt-4 font-editorial text-4xl font-bold text-ink">We Could Not Confirm Payment Yet</h1>
                <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-stone-600">{err}</p>
                <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-stone-500">
                  If money left your account, please do not worry — funds are never lost. Reach us on WhatsApp with your reference and we will verify immediately.
                </p>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <button type="button" onClick={runPaystackVerification} className="btn-gold px-6 py-3 text-xs font-bold uppercase tracking-widest">Check Again</button>
                  {config.contact.whatsappDigits && (
                    <a href={waLink(config.contact.whatsappDigits, `Hello, please help verify my payment (Paystack reference on my browser).`)} target="_blank" rel="noreferrer" className="btn-obsidian px-6 py-3 text-xs font-bold uppercase tracking-widest">
                      WhatsApp Support
                    </a>
                  )}
                  <Link to="/shop" className="px-4 py-3 text-xs font-semibold text-stone-600">Continue Shopping</Link>
                </div>
              </div>
            )}

            {!order && !(isCallback && err) && (
              <div className="border border-sand bg-paper p-7 sm:p-10">
                <div className="text-center">
                  <PackageSearch size={36} className="mx-auto text-gold" />
                  <h1 className="mt-4 font-editorial text-4xl font-bold text-ink">Track Your Order</h1>
                  <p className="mt-2 text-sm text-stone-600">Enter your order number and the email address you used at checkout.</p>
                </div>
                <form onSubmit={runLookup} className="mx-auto mt-8 max-w-lg space-y-4">
                  <label className="block text-xs font-semibold text-ink">
                    Order Number
                    <input required value={lookupInput.orderNumber} onChange={(e) => setLookupInput({ ...lookupInput, orderNumber: e.target.value })} placeholder="e.g. REL-20261222-ABCD1234" className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-4 py-3 text-sm font-normal outline-none focus:border-gold" />
                  </label>
                  <label className="block text-xs font-semibold text-ink">
                    Email Used at Checkout
                    <input required type="email" value={lookupInput.email} onChange={(e) => setLookupInput({ ...lookupInput, email: e.target.value })} className="mt-1.5 w-full border border-[#dfd5c3] bg-white px-4 py-3 text-sm font-normal outline-none focus:border-gold" />
                  </label>
                  {err && <div className="border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">{err}</div>}
                  <button type="submit" disabled={lookingUp} className="btn-obsidian w-full py-4 text-xs font-bold uppercase tracking-widest">
                    {lookingUp ? 'Searching…' : 'Find My Order'}
                  </button>
                </form>
              </div>
            )}

            {order && (
              <div className="space-y-6">
                {/* Confirmation banner */}
                <div className={`border p-7 sm:p-9 ${order.paymentStatus === 'paid' ? 'border-emerald-200 bg-emerald-50' : 'border-gold-soft bg-paper'}`}>
                  <div className="flex flex-col items-start gap-4 sm:flex-row">
                    <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${order.paymentStatus === 'paid' ? 'bg-emerald-600 text-white' : 'bg-gold text-obsidian'}`}>
                      {order.paymentStatus === 'paid' ? <CheckCircle2 size={28} /> : <Clock size={28} />}
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold">
                        {order.paymentStatus === 'paid' ? 'Payment Confirmed' : 'Order Received'}
                      </p>
                      <h1 className="mt-1 font-editorial text-4xl font-bold text-ink sm:text-[44px]">
                        {order.paymentStatus === 'paid'
                          ? 'Thank You — Your Order Is Confirmed!'
                          : order.paymentMethod === 'whatsapp' && order.paymentStatus === 'pending'
                            ? `Your Order Is Reserved, ${order.customerName.split(' ')[0]}!`
                            : `We Have Reserved Your Items, ${order.customerName.split(' ')[0]}!`}
                      </h1>
                      <p className="mt-3 text-sm text-stone-700">
                        Order Number: <strong className="font-mono text-base text-ink">{order.orderNumber}</strong>
                      </p>
                      <p className="mt-1 text-xs text-stone-500">Placed on {formatDateNice(order.createdAt)} · Save this page or order number to track your order.</p>

                      {order.paymentStatus === 'awaiting_verification' && (
                        <p className="mt-4 border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
                          <strong>Payment Verification In Progress:</strong> We have received your receipt and our team is checking our bank account. You will be notified once confirmed.
                        </p>
                      )}
                      {order.paymentStatus === 'paid' && (
                        <p className="mt-4 border border-emerald-200 bg-white px-4 py-3 text-xs leading-relaxed text-emerald-900">
                          Your payment of <strong>{formatNgn(order.totalNgn)}</strong> has been confirmed. Our team is preparing your fragrance order for dispatch.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-2">
                    <span className="rounded-full border border-[#ecd48c] bg-[#fff7dc] px-3 py-1.5 text-xs font-semibold text-ink">Payment: {STATUS_LABELS[order.paymentStatus] || order.paymentStatus}</span>
                    <span className="bg-cream px-3 py-1.5 text-xs font-semibold text-ink ring-1 ring-gold-soft">Status: {STATUS_LABELS[order.orderStatus] || order.orderStatus}</span>
                    <span className="bg-cream px-3 py-1.5 text-xs font-semibold text-ink ring-1 ring-gold-soft">Method: {order.paymentMethod.replace('_', ' ').toUpperCase()}</span>
                  </div>
                </div>

                {/* Branded receipts & invoice documents — after every purchase */}
                <div className="border border-sand bg-paper p-6 sm:p-8">
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-gold">Purchase Documents</p>
                      <h2 className="mt-1.5 font-editorial text-2xl font-bold text-ink sm:text-3xl">Your Order Documents</h2>
                      <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-stone-600 sm:text-sm">
                        Your invoice lists the amount due. Your receipt is issued separately after payment has been confirmed.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {order.paymentStatus === 'paid' ? (
                        <button
                          type="button"
                          disabled={Boolean(docLoading)}
                          onClick={() => openDocument('receipt')}
                          className="btn-gold inline-flex items-center gap-2 px-5 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-60"
                        >
                          {docLoading === 'receipt' ? <Loader2 size={14} className="animate-spin" /> : <Receipt size={15} />}
                          {order.paymentStatus === 'paid' ? 'View / Print Paid Receipt' : 'View / Print Receipt'}
                        </button>
  
                      ) : (
                        <span className="inline-flex items-center gap-2 border border-[#dfd5c3] bg-cream px-4 py-3 text-xs font-semibold text-stone-500"><Receipt size={14} /> Receipt available after payment</span>
                      )}
                      <button
                        type="button"
                        disabled={Boolean(docLoading)}
                        onClick={() => openDocument('invoice')}
                        className="btn-obsidian inline-flex items-center gap-2 px-5 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-60"
                      >
                        {docLoading === 'invoice' ? <Loader2 size={14} className="animate-spin" /> : <FileText size={15} />}
                        View Invoice
                      </button>
                    </div>
                  </div>
                  {docErr && <p className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{docErr}</p>}
                </div>

                {/* Bank transfer instructions */}
                {showBankDetails && order && (
                  <div className="border-2 border-gold bg-paper p-6 sm:p-8">
                    <p className="text-xs font-bold uppercase tracking-widest text-gold">Step 1 — Transfer {formatNgn(order.totalNgn)}</p>
                    <h2 className="mt-2 font-editorial text-3xl font-bold text-ink">Complete Your Bank Transfer</h2>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div className="border border-sand bg-cream p-4">
                        <p className="text-[11px] uppercase tracking-wider text-stone-500">Bank Name</p>
                        <p className="mt-1 text-base font-bold text-ink">{config.payments.bankName}</p>
                      </div>
                      <div className="border border-sand bg-cream p-4">
                        <p className="text-[11px] uppercase tracking-wider text-stone-500">Account Name</p>
                        <p className="mt-1 text-base font-bold text-ink">{config.payments.accountName}</p>
                      </div>
                      <div className="border border-sand bg-cream p-4">
                        <p className="text-[11px] uppercase tracking-wider text-stone-500">Account Number</p>
                        <div className="mt-1 flex items-center justify-between">
                          <p className="text-xl font-bold tracking-wider text-ink">{config.payments.accountNumber}</p>
                          <button type="button" onClick={() => copyText('acct', config.payments.accountNumber)} className="text-xs font-semibold text-gold hover:underline">
                            {copied === 'acct' ? 'Copied ✓' : <span className="inline-flex items-center gap-1"><Copy size={12} /> Copy</span>}
                          </button>
                        </div>
                      </div>
                      <div className="border border-sand bg-cream p-4">
                        <p className="text-[11px] uppercase tracking-wider text-stone-500">Exact Amount</p>
                        <div className="mt-1 flex items-center justify-between">
                          <p className="text-xl font-bold text-ink">{formatNgn(order.totalNgn)}</p>
                          <button type="button" onClick={() => copyText('amt', String(order.totalNgn))} className="text-xs font-semibold text-gold hover:underline">
                            {copied === 'amt' ? 'Copied ✓' : <span className="inline-flex items-center gap-1"><Copy size={12} /> Copy</span>}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Upload receipt */}
                {needsPayment && order && (
                  <div className="border border-sand bg-paper p-6 sm:p-8">
                    <p className="text-xs font-bold uppercase tracking-widest text-gold">Step 2 — Proof of Payment</p>
                    <h2 className="mt-2 font-editorial text-3xl font-bold text-ink">Upload Your Transfer Receipt</h2>
                    <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
                      Upload a clear screenshot or photo of your transfer confirmation. You can also view the status of your order here anytime.
                    </p>

                    {previewUrl && (
                      <div className="relative mt-5 inline-block border border-sand bg-cream p-2">
                        <img src={previewUrl} alt="Selected transfer receipt preview" className="max-h-64 w-auto object-contain" />
                        <button type="button" onClick={() => pickFile(null)} aria-label="Remove selected image" className="absolute top-3 right-3 rounded-full border border-sand bg-white p-1.5 text-ink shadow">
                          <X size={14} />
                        </button>
                      </div>
                    )}

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 border border-[#dfd5c3] bg-cream px-5 py-3 text-xs font-bold uppercase tracking-wider text-ink hover:border-gold">
                        <Upload size={15} /> {selectedFile ? 'Choose Different Photo' : 'Choose Receipt Image'}
                        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => pickFile(e.target.files?.[0] || null)} />
                      </label>
                      {selectedFile && (
                        <button type="button" disabled={uploading} onClick={uploadReceipt} className="btn-gold px-6 py-3 text-xs font-bold uppercase tracking-widest">
                          {uploading ? 'Uploading Receipt…' : 'Submit Receipt for Verification'}
                        </button>
                      )}
                    </div>
                    {uploadMsg && (
                      <div className={`mt-4 border px-4 py-3 text-xs leading-relaxed ${uploadMsg.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-800'}`}>
                        {uploadMsg.text}
                      </div>
                    )}
                  </div>
                )}

                {/* WhatsApp completion for whatsapp orders */}
                {order.paymentMethod === 'whatsapp' && needsPayment && order && (
                  <div className="border border-emerald-300 bg-emerald-50 p-6 sm:p-8">
                    <h2 className="font-editorial text-2xl font-bold text-emerald-950">Finish on WhatsApp with Our Concierge</h2>
                    <p className="mt-2 text-xs leading-relaxed text-emerald-900/80 sm:text-sm">
                      Tap below to open a WhatsApp chat pre-filled with your order <strong>{order.orderNumber}</strong>. Our team will confirm stock, delivery and payment details with you directly.
                    </p>
                    <a href={payUrlWa} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 bg-emerald-600 px-7 py-4 text-xs font-bold uppercase tracking-widest text-white transition hover:bg-emerald-700">
                      <MessageCircle size={16} /> Continue on WhatsApp
                    </a>
                  </div>
                )}

                {/* Order summary & timeline */}
                <div className="grid gap-6 md:grid-cols-5">
                  <div className="border border-sand bg-paper p-6 sm:p-7 md:col-span-3">
                    <h3 className="font-editorial text-2xl font-bold text-ink">Items in Your Order</h3>
                    <ul className="mt-4 divide-y divide-sand">
                      {order.items.map((it, i) => (
                        <li key={`${it.name}-${i}`} className="flex items-center gap-3 py-3.5">
                          {it.imageUrl && (
                            <div className="h-14 w-12 shrink-0 bg-cream">
                              <img src={it.imageUrl} alt={it.name} className="h-full w-full object-cover" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-ink sm:text-sm">{it.name}</p>
                            <p className="text-xs text-stone-500">{it.size ? `Size: ${it.size} · ` : ''}Qty {it.quantity} × {formatNgn(it.unitPriceNgn)}</p>
                          </div>
                          <span className="text-xs font-bold text-ink sm:text-sm">{formatNgn(it.lineTotalNgn)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 space-y-1.5 border-t border-sand pt-4 text-xs sm:text-sm">
                      <div className="flex justify-between text-stone-600"><span>Subtotal</span><span>{formatNgn(order.subtotalNgn)}</span></div>
                      <div className="flex justify-between text-stone-600"><span>Delivery ({order.deliveryZone})</span><span>{order.deliveryFeeNgn === 0 ? 'Free' : formatNgn(order.deliveryFeeNgn)}</span></div>
                      <div className="flex justify-between pt-2 text-base font-bold text-ink"><span>Total</span><span>{formatNgn(order.totalNgn)}</span></div>
                    </div>
                    <div className="mt-5 border-t border-sand pt-4 text-xs leading-relaxed text-stone-600">
                      <p className="font-semibold text-ink">Deliver to: {order.customerName} ({order.customerPhone})</p>
                      <p className="mt-1">{order.deliveryAddress}{order.city ? `, ${order.city}` : ''}</p>
                    </div>
                  </div>

                  <div className="border border-sand bg-paper p-6 sm:p-7 md:col-span-2">
                    <h3 className="font-editorial text-2xl font-bold text-ink">Order Activity</h3>
                    {order.timeline && order.timeline.length > 0 ? (
                      <ul className="mt-4 space-y-4">
                        {order.timeline.map((ev, i) => (
                          <li key={i} className="flex gap-3">
                            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${i === order.timeline!.length - 1 ? 'bg-gold' : 'bg-stone-300'}`} />
                            <div>
                              <p className="text-xs font-semibold text-ink">{EVENT_LABELS[ev.event] || ev.event.replace(/_/g, ' ')}</p>
                              <p className="text-[11px] text-stone-500">{formatDateNice(ev.at)}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-xs text-stone-500">Your order was placed and is awaiting next updates.</p>
                    )}

                    {config.contact.whatsappDigits && (
                      <a
                        href={waLink(config.contact.whatsappDigits, `Hello Ramat Essence Luxe, I am checking on my order ${order.orderNumber}.`)}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-6 flex items-center justify-center gap-2 border border-sand bg-cream py-3 text-xs font-bold text-ink transition hover:border-gold"
                      >
                        <MessageCircle size={14} className="text-emerald-700" /> Ask About This Order
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border border-sand bg-paper px-6 py-5">
                  <Link to="/shop" className="btn-obsidian px-6 py-3 text-xs font-bold uppercase tracking-widest">Continue Shopping</Link>
                  <button
                    type="button"
                    onClick={() => { const copy = { ...order }; setOrder(null); setLookupInput({ orderNumber: copy.orderNumber, email: '' }); }}
                    className="text-xs font-semibold text-stone-500 hover:text-gold"
                  >
                    Track a different order →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <Modal
        open={Boolean(docView)}
        onClose={() => setDocView(null)}
        title={docView?.title || 'Document'}
        subtitle={`${config.brand.name} · ${config.brand.cacLabel || 'CAC Registered Business'}`}
        maxWidth="max-w-5xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-stone-600">
              {docView?.kind === 'receipt' && docView.paymentStatus === 'paid'
                ? 'Official PAID receipt — payment confirmed by Ramat Essence Luxe.'
                : 'Tip: choose “Save as PDF” in the print dialog to keep a digital copy.'}
            </span>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setDocView(null)} className="border border-sand bg-white px-4 py-2.5 text-xs font-semibold text-ink">
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const win = docIframeRef.current?.contentWindow;
                  if (win) { win.focus(); win.print(); }
                }}
                className="btn-obsidian inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold"
              >
                <Printer size={14} /> Print / Save PDF
              </button>
            </div>
          </div>
        }
      >
        {docView && (
          <iframe
            ref={docIframeRef}
            title={docView.kind === 'receipt' ? 'Receipt' : 'Invoice'}
            srcDoc={docView.html}
            sandbox="allow-same-origin allow-modals"
            className="h-[68vh] w-full border border-sand bg-white"
          />
        )}
      </Modal>
    </div>
  );
};

void computeDeliveryFee;
