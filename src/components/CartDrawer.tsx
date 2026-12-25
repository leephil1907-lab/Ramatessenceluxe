import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, X } from 'lucide-react';
import { Link, navigate, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { formatNgn } from '../lib/api';
import { computeDeliveryFee } from '../lib/pricing';
import { SelectDropdown } from './SelectDropdown';

export const CartDrawer: React.FC = () => {
  const { cartOpen, setCartOpen, resolvedCart, cartCount, cartSubtotal, updateCartQty, removeFromCart, config } = useStore();
  const zones = config.delivery?.zones || [];
  const [zoneId, setZoneId] = useState('');

  useEffect(() => {
    if (!zoneId && zones.length) setZoneId(zones[0].id);
  }, [zones, zoneId]);

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setCartOpen(false); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [cartOpen, setCartOpen]);

  const selectedZone = zones.find((z) => z.id === zoneId) || zones[0];
  const freeThreshold = config.delivery?.freeShippingThresholdNgn || 0;
  const fee = computeDeliveryFee(cartSubtotal, selectedZone, freeThreshold);
  const remainingForFree = freeThreshold > 0 ? Math.max(0, freeThreshold - cartSubtotal) : 0;
  const progress = freeThreshold > 0 ? Math.min(100, Math.round((cartSubtotal / freeThreshold) * 100)) : 100;

  const waText = resolvedCart.length
    ? `Hello Ramat Essence Luxe, I would like to order:\n${resolvedCart.map((r) => `• ${r.product.name} (${r.size}) × ${r.quantity} — ${formatNgn(r.lineTotalNgn)}`).join('\n')}\nSubtotal: ${formatNgn(cartSubtotal)}`
    : '';

  return (
    <AnimatePresence>
      {cartOpen && (
        <div className="fixed inset-0 z-[105]" role="dialog" aria-modal="true" aria-label="Shopping bag">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-[#241d14]/35 backdrop-blur-[1px]"
            onClick={() => setCartOpen(false)}
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 330 }}
            className="absolute inset-y-0 right-0 flex w-full max-w-[430px] flex-col bg-paper shadow-2xl"
          >
        <div className="flex items-center justify-between border-b border-[#ebe3d2] bg-[#faf7f1] px-6 py-5 text-ink">
          <div className="flex items-center gap-2.5">
            <ShoppingBag size={18} className="text-gold" />
            <h2 className="font-editorial text-2xl font-semibold">Your Shopping Bag</h2>
            <span className="text-xs font-semibold text-gold">({cartCount})</span>
          </div>
          <button type="button" onClick={() => setCartOpen(false)} aria-label="Close bag" className="p-1.5 text-stone-600 hover:text-ink">
            <X size={22} />
          </button>
        </div>

        {resolvedCart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-cream text-gold">
              <ShoppingBag size={30} />
            </div>
            <h3 className="mt-6 font-editorial text-3xl font-bold text-ink">Your bag is empty</h3>
            <p className="mt-2 text-sm leading-relaxed text-stone-500">
              Discover our concentrated perfume oils, extraits and signature gift sets.
            </p>
            <button
              type="button"
              onClick={() => { setCartOpen(false); navigate('/shop'); }}
              className="btn-obsidian mt-7 px-7 py-3.5 text-xs font-bold uppercase tracking-widest"
            >
              Explore the Collection
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {freeThreshold > 0 && (
                <div className="mb-5 bg-cream p-4">
                  <p className="text-xs font-medium text-ink">
                    {remainingForFree > 0 ? (
                      <>Add <strong className="text-gold">{formatNgn(remainingForFree)}</strong> more to unlock <strong>free delivery</strong>.</>
                    ) : (
                      <span className="font-semibold text-emerald-700">You have unlocked free delivery on your order!</span>
                    )}
                  </p>
                  <div className="mt-2.5 h-1.5 w-full bg-sand">
                    <div className="h-full bg-gold transition-all duration-300" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              )}

              <motion.ul layout className="space-y-5">
                <AnimatePresence initial={false}>
                {resolvedCart.map((item) => (
                  <motion.li layout key={`${item.product.id}-${item.size}`} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="flex gap-4 border-b border-sand/80 pb-5">
                    <Link to={`/product/${encodeURIComponent(item.product.slug)}`} onClick={() => setCartOpen(false)} className="h-24 w-20 shrink-0 overflow-hidden bg-cream">
                      <img src={item.product.imageUrl} alt={item.product.name} className="h-full w-full object-cover" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/product/${encodeURIComponent(item.product.slug)}`}
                        onClick={() => setCartOpen(false)}
                        className="line-clamp-2 font-editorial text-lg font-bold leading-tight text-ink hover:text-gold"
                      >
                        {item.product.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-stone-500">Size: <span className="font-semibold text-stone-700">{item.size}</span></p>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#dfd5c3] bg-white">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => updateCartQty(item.product.id, item.size, item.quantity - 1)}
                            className="flex h-8 w-8 items-center justify-center text-ink hover:bg-cream"
                          >
                            <Minus size={12} />
                          </button>
                          <motion.span key={item.quantity} initial={{ scale: 1.18, color: '#b3924d' }} animate={{ scale: 1, color: 'inherit' }} transition={{ duration: 0.2 }} className="w-8 text-center text-xs font-bold">{item.quantity}</motion.span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            disabled={item.quantity >= item.maxStock}
                            onClick={() => updateCartQty(item.product.id, item.size, item.quantity + 1)}
                            className="flex h-8 w-8 items-center justify-center text-ink hover:bg-cream disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                        <span className="text-sm font-bold text-ink">{formatNgn(item.lineTotalNgn)}</span>
                      </div>
                      {item.maxStock > 0 && item.quantity >= item.maxStock && (
                        <p className="mt-1 text-[10px] text-amber-700">Maximum in stock ({item.maxStock})</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product.id, item.size)}
                      aria-label={`Remove ${item.product.name}`}
                      className="self-start p-1 text-stone-400 hover:text-red-600"
                    >
                      <Trash2 size={16} />
                    </button>
                  </motion.li>
                ))}
                </AnimatePresence>
              </motion.ul>
            </div>

            <div className="border-t border-sand bg-white px-6 py-5">
              {zones.length > 0 ? (
                <div>
                  <span className="block text-xs font-semibold text-stone-600">Delivery zone preview</span>
                  <SelectDropdown
                    variant="field"
                    ariaLabel="Delivery zone preview"
                    value={selectedZone?.id || ''}
                    onChange={setZoneId}
                    options={zones.map((z) => ({
                      value: z.id,
                      label: `${z.name} — ${computeDeliveryFee(cartSubtotal, z, freeThreshold) === 0 ? 'Free' : formatNgn(z.feeNgn)}${z.eta ? ` (${z.eta})` : ''}`,
                    }))}
                  />
                  {selectedZone?.eta && (
                    <p className="mt-2 text-[11px] font-semibold text-stone-700">Usual delivery time: {selectedZone.eta}</p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-stone-500">{config.delivery?.note || 'Delivery fee is confirmed based on your location.'}</p>
              )}

              <div className="mt-4 space-y-1.5 text-sm">
                <div className="flex justify-between text-stone-600">
                  <span>Subtotal</span><span className="font-semibold text-ink">{formatNgn(cartSubtotal)}</span>
                </div>
                {zones.length > 0 && (
                  <div className="flex justify-between text-stone-600">
                    <span>Delivery {selectedZone ? `(${selectedZone.name})` : 'estimate'}</span><span className="font-semibold text-ink">{fee === 0 ? 'Free' : formatNgn(fee)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-sand pt-3 text-base font-bold text-ink">
                  <span>Estimated Total</span><span>{formatNgn(cartSubtotal + (zones.length ? fee : 0))}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => { setCartOpen(false); navigate('/checkout'); }}
                className="btn-obsidian mt-4 flex w-full items-center justify-center gap-2 rounded-full py-4 text-xs font-bold uppercase tracking-widest"
              >
                Proceed to Checkout <ArrowRight size={15} />
              </button>

              {waLink(config.contact.whatsappDigits, waText).startsWith('https://') && (
                <a
                  href={waLink(config.contact.whatsappDigits, waText)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2.5 block w-full border border-[#dfd5c3] bg-white py-2.5 text-center text-xs font-semibold text-ink transition hover:bg-cream"
                >
                  Order via WhatsApp instead
                </a>
              )}

              {zones.length > 0 && (
                <p className="mt-2.5 text-center text-[10px] leading-relaxed text-stone-500">
                  {zones.map((z) => `${z.name}: ${computeDeliveryFee(cartSubtotal, z, freeThreshold) === 0 ? 'Free' : formatNgn(z.feeNgn)}${z.eta ? ` · ${z.eta}` : ''}`).join('  |  ')}
                </p>
              )}
              <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
                <ShieldCheck size={13} className="text-gold" /> Guest checkout available · Prices in NGN (₦)
              </p>
            </div>
          </>
        )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
