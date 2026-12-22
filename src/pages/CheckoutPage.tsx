import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, CreditCard, Landmark, Loader2, Lock, MessageCircle, ShieldCheck, ShoppingBag } from 'lucide-react';
import type { DeliveryZone } from '../lib/types';
import { apiFetch, formatNgn, rememberOrderToken, rememberPendingPayment } from '../lib/api';
import { Link, navigate, waLink } from '../lib/router';
import { computeDeliveryFee } from '../lib/pricing';
import { usePageMeta, useStore } from '../lib/store';
import { SelectDropdown } from '../components/SelectDropdown';
import { trackBeginCheckout } from '../lib/analytics';

const field = 'mt-2 w-full border border-[#dfd5c3] bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-gold';

export const CheckoutPage: React.FC = () => {
  usePageMeta('Checkout — Ramat Essence Luxe', 'Fast, secure guest checkout in Naira (₦) with nationwide delivery across Nigeria.');
  const { resolvedCart, cartSubtotal, productsLoading, config, clearCart, user, toast } = useStore();

  const zones = config.delivery?.zones || [];
  const freeThreshold = config.delivery?.freeShippingThresholdNgn || 0;

  const paymentOptions = useMemo(() => {
    const opts: { id: 'bank_transfer' | 'paystack' | 'whatsapp'; label: string; desc: string; icon: React.ReactNode }[] = [];
    if (config.integrations?.paystackEnabled) {
      opts.push({
        id: 'paystack',
        label: 'Pay Online with Paystack',
        desc: 'Instant checkout with card, bank transfer, USSD or mobile money.',
        icon: <CreditCard size={20} />,
      });
    }
    if (config.integrations?.bankTransferEnabled && config.payments.bankName && config.payments.accountNumber) {
      opts.push({
        id: 'bank_transfer',
        label: 'Direct Bank Transfer',
        desc: 'Transfer to our account and upload your receipt. Your items are reserved immediately.',
        icon: <Landmark size={20} />,
      });
    }
    if (config.integrations?.whatsappEnabled && config.contact.whatsappDigits) {
      opts.push({
        id: 'whatsapp',
        label: 'Order via WhatsApp Concierge',
        desc: 'Reserve your items now and complete payment with our team on WhatsApp.',
        icon: <MessageCircle size={20} />,
      });
    }
    return opts;
  }, [config]);

  const [paymentMethod, setPaymentMethod] = useState<string>('bank_transfer');
  const [zoneId, setZoneId] = useState<string>(zones[0]?.id || '');
  const [form, setForm] = useState({
    customerName: '', customerEmail: '', customerPhone: '', deliveryAddress: '', city: '', notes: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!zoneId && zones.length) setZoneId(zones[0].id);
    else if (zoneId && !zones.some((z) => z.id === zoneId) && zones.length) setZoneId(zones[0].id);
  }, [zones, zoneId]);

  useEffect(() => {
    if (paymentOptions.length && !paymentOptions.some((o) => o.id === paymentMethod)) {
      setPaymentMethod(paymentOptions[0].id);
    }
  }, [paymentOptions, paymentMethod]);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        customerName: prev.customerName || user.fullName || '',
        customerEmail: prev.customerEmail || user.email || '',
        customerPhone: prev.customerPhone || user.phone || '',
        deliveryAddress: prev.deliveryAddress || user.address || '',
        city: prev.city || user.city || '',
      }));
    }
  }, [user]);

  const selectedZone: DeliveryZone | undefined = zones.find((z) => z.id === zoneId) || zones[0];
  const deliveryFee = computeDeliveryFee(cartSubtotal, selectedZone, freeThreshold);
  const showZonePicker = selectedZone && (paymentMethod !== 'whatsapp' || zones.length > 0);

  const overStockItems = resolvedCart.filter((r) => r.maxStock <= 0 || r.quantity > r.maxStock);

  const checkoutTrackedRef = useRef(false);
  useEffect(() => {
    if (checkoutTrackedRef.current || !resolvedCart.length) return;
    checkoutTrackedRef.current = true;
    trackBeginCheckout(
      resolvedCart.map((r) => ({
        id: r.product.id,
        name: r.product.name,
        category: r.product.category,
        priceNgn: r.unitPriceNgn,
        quantity: r.quantity,
      })),
      cartSubtotal
    );
  }, [resolvedCart, cartSubtotal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!resolvedCart.length) { setErr('Your shopping bag is empty.'); return; }
    if (overStockItems.length) {
      setErr('Some items in your bag have limited stock remaining. Please reduce their quantities in your bag and try again.');
      return;
    }
    if (!paymentMethod) {
      setErr('Please choose how you would like to pay.');
      return;
    }
    setBusy(true);
    try {
      const token = localStorage.getItem('rel_token') || undefined;
      const res = await apiFetch<{
        ok: boolean;
        orderNumber: string;
        checkoutToken: string;
        trackUrl: string;
        authorizationUrl: string | null;
        reference: string | null;
        whatsappUrl: string | null;
      }>('/api/checkout', {
        method: 'POST',
        token,
        body: {
          ...form,
          deliveryZoneId: selectedZone?.id || zoneId || '',
          paymentMethod,
          items: resolvedCart.map((r) => ({ productId: r.product.id, size: r.variant.size, quantity: r.quantity })),
        },
      });

      clearCart();
      rememberOrderToken(res.orderNumber, res.checkoutToken);
      toast('Order placed! Your items have been reserved.', 'success');

      if (paymentMethod === 'paystack' && res.authorizationUrl) {
        rememberPendingPayment(res.reference || res.orderNumber, res.orderNumber);
        window.location.assign(res.authorizationUrl);
        return;
      }

      if (res.whatsappUrl) {
        try { sessionStorage.setItem(`rel_wa_${res.orderNumber}`, res.whatsappUrl); } catch (_) { /* ignore */ }
      }
      navigate(res.trackUrl || `/order-success?order=${encodeURIComponent(res.orderNumber)}&token=${encodeURIComponent(res.checkoutToken)}`, { replace: true });
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'We could not place your order. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (productsLoading && !resolvedCart.length) {
    return <div className="bg-cream py-24 text-center text-sm text-stone-600">Preparing your checkout…</div>;
  }

  if (!resolvedCart.length && !busy) {
    return (
      <div className="bg-cream px-5 py-24 text-center">
        <ShoppingBag size={40} className="mx-auto text-gold" />
        <h1 className="mt-4 font-editorial text-4xl font-bold">Your bag is empty</h1>
        <p className="mt-2 text-sm text-stone-600">Add your favourite fragrances before heading to checkout.</p>
        <Link to="/shop" className="btn-gold mt-7 inline-block px-7 py-3.5 text-xs font-bold uppercase tracking-widest">Shop Our Collection</Link>
      </div>
    );
  }

  return (
    <div className="bg-cream px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
      <div className="mx-auto max-w-[1220px]">
        <div className="text-xs text-stone-500">
          <Link to="/shop" className="hover:text-gold">Shop</Link>
          <span className="mx-2">/</span>
          <span className="font-semibold text-ink">Secure Checkout</span>
        </div>
        <h1 className="mt-3 font-editorial text-4xl font-bold text-ink sm:text-5xl">Complete Your Order</h1>

        <div className="mt-4 flex flex-wrap items-center gap-3 border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-xs text-emerald-900">
          <ShieldCheck size={18} className="shrink-0 text-emerald-700" />
          <p>
            <strong>Guest checkout is open — no account needed.</strong>{' '}
            {user ? `Ordering as ${user.email}.` : (
              <>Have an account? <Link to="/auth?next=/checkout" className="font-bold underline underline-offset-2">Sign in to pre-fill your details</Link> (optional).</>
            )}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 grid items-start gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            {/* Delivery details */}
            <section className="border border-sand bg-paper p-6 sm:p-8">
              <h2 className="font-editorial text-2xl font-bold text-ink">1. Delivery Information</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-ink">
                  Full Name *
                  <input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className={field} placeholder="Receiver's full name" />
                </label>
                <label className="block text-xs font-semibold text-ink">
                  Email Address * (for order confirmation)
                  <input required type="email" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} className={field} placeholder="you@example.com" />
                </label>
                <label className="block text-xs font-semibold text-ink sm:col-span-2">
                  Phone Number * (for courier updates)
                  <input required value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} className={field} placeholder="08012345678" />
                </label>

                {zones.length > 0 && (
                  <div className="sm:col-span-2">
                    <span className="block text-xs font-semibold text-ink">
                      Delivery Zone * {freeThreshold > 0 && <span className="font-normal text-stone-500">(Free delivery over {formatNgn(freeThreshold)})</span>}
                    </span>
                    <SelectDropdown
                      variant="field"
                      ariaLabel="Delivery Zone"
                      value={selectedZone?.id || ''}
                      onChange={setZoneId}
                      options={zones.map((z) => ({
                        value: z.id,
                        label: `${z.name} — ${computeDeliveryFee(cartSubtotal, z, freeThreshold) === 0 ? 'Free delivery' : formatNgn(z.feeNgn)}`,
                      }))}
                    />
                  </div>
                )}

                <label className="block text-xs font-semibold text-ink sm:col-span-2">
                  Street Address * (house number, street, estate, landmark)
                  <input required value={form.deliveryAddress} onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })} className={field} placeholder="E.g. 14 Adeola Odeku Street, Victoria Island" />
                </label>
                <label className="block text-xs font-semibold text-ink sm:col-span-2">
                  City / Town *
                  <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={field} placeholder="E.g. Lagos, Abuja, Port Harcourt, Ibadan" />
                </label>
                <label className="block text-xs font-semibold text-ink sm:col-span-2">
                  Order Notes (optional — gift note or delivery instruction)
                  <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={field} />
                </label>
              </div>
            </section>

            {/* Payment method */}
            <section className="border border-sand bg-paper p-6 sm:p-8">
              <h2 className="font-editorial text-2xl font-bold text-ink">2. Payment Method</h2>
              {paymentOptions.length === 0 ? (
                <p className="mt-4 text-sm text-stone-600">Payment options are being updated. Please reach us directly on <Link to="/contact" className="font-semibold text-gold underline">our Contact page</Link>.</p>
              ) : (
                <div className="mt-5 space-y-3">
                  {paymentOptions.map((opt) => {
                    const active = paymentMethod === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className={`flex cursor-pointer items-start gap-4 border p-4 transition sm:p-5 ${
                          active ? 'border-gold bg-cream shadow-[0_0_0_1px_#b98a2f]' : 'border-[#e5dccb] bg-white hover:border-gold/60'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={opt.id}
                          checked={active}
                          onChange={() => setPaymentMethod(opt.id)}
                          className="mt-1 accent-[#b98a2f]"
                        />
                        <span className={`mt-0.5 ${active ? 'text-gold' : 'text-stone-500'}`}>{opt.icon}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-ink">{opt.label}</span>
                            {active && <CheckCircle2 size={16} className="text-gold" />}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-stone-600">{opt.desc}</p>

                          {opt.id === 'bank_transfer' && active && config.payments.bankName && (
                            <div className="mt-3 border border-gold-soft/60 bg-white p-4 text-xs leading-relaxed text-ink">
                              <p className="text-[10px] font-bold uppercase tracking-widest text-gold">Transfer To</p>
                              <p className="mt-1">Bank: <strong>{config.payments.bankName}</strong></p>
                              <p>Account Name: <strong>{config.payments.accountName}</strong></p>
                              <p className="text-sm font-bold">Account Number: {config.payments.accountNumber}</p>
                              <p className="mt-2 text-[11px] text-stone-500">After placing your order, you can upload your transfer receipt directly on your order confirmation page.</p>
                            </div>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Order summary */}
          <aside className="border border-sand bg-paper p-6 sm:p-7 lg:sticky lg:top-32 lg:col-span-5">
            <h2 className="font-editorial text-2xl font-bold text-ink">Order Summary</h2>
            <ul className="mt-5 space-y-4 border-b border-sand pb-5">
              {resolvedCart.map((r) => (
                <li key={`${r.product.id}-${r.size}`} className="flex items-center gap-3">
                  <div className="relative h-16 w-14 shrink-0 bg-cream">
                    <img src={r.product.imageUrl} alt={r.product.name} className="h-full w-full object-cover" />
                    <span className="absolute -top-2 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold text-white">{r.quantity}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-xs font-bold text-ink">{r.product.name}</p>
                    <p className="text-[11px] text-stone-500">{r.size} · {formatNgn(r.unitPriceNgn)} each</p>
                    {r.quantity > r.maxStock && (
                      <p className="mt-1 text-[10px] font-semibold text-red-600">Only {r.maxStock} left in stock — please reduce quantity in bag</p>
                    )}
                  </div>
                  <span className="text-xs font-bold text-ink">{formatNgn(r.lineTotalNgn)}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span><span className="font-semibold text-ink">{formatNgn(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>Delivery {selectedZone ? `(${selectedZone.name})` : ''}</span>
                <span className="font-semibold text-ink">
                  {selectedZone ? (deliveryFee === 0 ? 'Free' : formatNgn(deliveryFee)) : 'Confirmed with team'}
                </span>
              </div>
              {selectedZone?.eta && (
                <p className="text-right text-[11px] text-stone-500">Usual delivery time for {selectedZone.name}: {selectedZone.eta}</p>
              )}
              <div className="flex justify-between border-t border-sand pt-3 text-lg font-bold text-ink sm:text-xl">
                <span>Total (NGN)</span>
                <span>{formatNgn(cartSubtotal + (showZonePicker || selectedZone ? deliveryFee : 0))}</span>
              </div>
            </div>

            {err && <div className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-800">{err}</div>}
            {overStockItems.length > 0 && (
              <Link to="/shop" onClick={() => navigate('/shop')} className="mt-3 block text-center text-xs font-semibold text-red-700 underline">
                Review items in your bag
              </Link>
            )}

            <button
              type="submit"
              disabled={busy || !paymentOptions.length}
              className="btn-gold mt-6 flex w-full items-center justify-center gap-2 py-4 text-xs font-bold uppercase tracking-[0.16em]"
            >
              {busy ? <><Loader2 size={16} className="animate-spin" /> Processing Order…</> : (
                paymentMethod === 'paystack'
                  ? `Proceed to Pay ${formatNgn(cartSubtotal + (selectedZone ? deliveryFee : 0))}`
                  : paymentMethod === 'whatsapp'
                    ? 'Place Order & Continue on WhatsApp'
                    : 'Place Order — Reserve My Items'
              )}
            </button>

            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
              <Lock size={12} /> Secure checkout · Billed in NGN (₦)
            </p>
            {config.contact.whatsappDigits && (
              <p className="mt-4 text-center text-xs text-stone-500">
                Prefer personal help?{' '}
                <a href={waLink(config.contact.whatsappDigits, 'Hello, I need help placing an order.')} target="_blank" rel="noreferrer" className="font-semibold text-gold hover:underline">Chat on WhatsApp</a>
              </p>
            )}
          </aside>
        </form>
      </div>
    </div>
  );
};

void waLink;
