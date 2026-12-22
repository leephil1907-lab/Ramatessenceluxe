import React from 'react';
import { Link } from '../lib/router';
import { formatNgn } from '../lib/api';
import { usePageMeta, useStore } from '../lib/store';

export const LegalPage: React.FC<{ kind: 'privacy' | 'terms' | 'delivery-returns' }> = ({ kind }) => {
  const { config } = useStore();

  const meta = {
    privacy: { title: 'Privacy Policy', kicker: 'Your Data & Your Trust' },
    terms: { title: 'Terms of Service', kicker: 'Store Policies' },
    'delivery-returns': { title: 'Delivery & Returns', kicker: 'Nationwide Delivery & Care' },
  }[kind];

  usePageMeta(`${meta.title} — Ramat Essence Luxe`);

  return (
    <div>
      <section className="bg-obsidian px-5 py-14 text-white sm:px-8">
        <div className="mx-auto max-w-4xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-gold">{meta.kicker}</p>
          <h1 className="mt-3 font-editorial text-5xl font-bold sm:text-6xl">{meta.title}</h1>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
        <div className="article-body space-y-8 text-sm leading-relaxed text-stone-700 sm:text-base">
          {kind === 'delivery-returns' && (
            <>
              <div className="border border-sand bg-cream p-6">
                <h2 className="font-editorial text-2xl font-bold text-ink">Delivery Zones &amp; Fees</h2>
                <p className="mt-2 text-sm text-stone-600">
                  {config.delivery.note || 'Delivery fees depend on destination zone. Your exact delivery fee is calculated and shown at checkout before you place your order.'}
                </p>
                {config.delivery.freeShippingThresholdNgn > 0 && (
                  <p className="mt-3 text-sm font-semibold text-ink">
                    Enjoy free delivery on orders with a subtotal of {formatNgn(config.delivery.freeShippingThresholdNgn)} or more.
                  </p>
                )}
                {config.delivery.zones.length > 0 ? (
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full border-collapse bg-white text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-obsidian text-left text-white">
                          <th className="px-4 py-3 font-semibold">Delivery Zone</th>
                          <th className="px-4 py-3 text-right font-semibold">Standard Fee</th>
                        </tr>
                      </thead>
                      <tbody>
                        {config.delivery.zones.map((z) => (
                          <tr key={z.id} className="border-b border-sand">
                            <td className="px-4 py-3 font-medium text-ink">{z.name}</td>
                            <td className="px-4 py-3 text-right font-bold text-gold">
                              {config.delivery.freeShippingThresholdNgn > 0 && `Free above ${formatNgn(config.delivery.freeShippingThresholdNgn)} · `}
                              {z.feeNgn > 0 ? formatNgn(z.feeNgn) : 'Free'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-stone-600">Please contact us on WhatsApp to confirm delivery to your location.</p>
                )}
              </div>

              <div>
                <h2 className="font-editorial text-3xl font-bold text-ink">How Delivery Works</h2>
                <p className="mt-2">
                  Once your payment is confirmed, our team carefully prepares your items and hands them to our courier partners for dispatch to your chosen delivery zone. Delivery timelines depend on the courier service and your location — you will receive order status updates along the way.
                </p>
                <p className="mt-2">
                  Please ensure your phone number is reachable so the courier can contact you on arrival. For delivery questions, use our <Link to="/order-success" className="font-semibold text-gold underline underline-offset-2">order tracking page</Link> or message us on WhatsApp with your order number.
                </p>
              </div>

              <div>
                <h2 className="font-editorial text-3xl font-bold text-ink">Returns &amp; Damaged Items</h2>
                <p className="mt-2 whitespace-pre-line">{config.returnPolicy}</p>
              </div>
            </>
          )}

          {kind === 'privacy' && (
            <>
              <p>At Ramat Essence Luxe, we value your privacy. This policy explains what personal information we collect when you visit our website, place an order, create an account or contact us, and how we use and protect it.</p>
              <div>
                <h2 className="font-editorial text-3xl font-bold text-ink">Information We Collect</h2>
                <ul className="mt-2 list-disc space-y-2 pl-5">
                  <li><strong>Order &amp; delivery details:</strong> your name, email address, phone number, delivery address, city and order history.</li>
                  <li><strong>Account details:</strong> if you create an account, your email and securely hashed password (we never store plain-text passwords).</li>
                  <li><strong>Payment information:</strong> your chosen payment method and payment reference. Card payments are processed directly by Paystack when enabled; we do not store full card numbers on our servers. Bank transfer receipts you upload are stored privately for payment verification only.</li>
                  <li><strong>Reviews &amp; enquiries:</strong> names, messages and reviews you submit (your email is used for verification and moderation only — never displayed publicly).</li>
                </ul>
              </div>
              <div>
                <h2 className="font-editorial text-3xl font-bold text-ink">How We Use Your Information</h2>
                <p className="mt-2">We use your information to fulfil and deliver orders, verify payments, provide customer support, send order status updates you request, maintain the security of our store, and (only when you subscribe) send our newsletter. You can unsubscribe from newsletter emails at any time.</p>
              </div>
              <div>
                <h2 className="font-editorial text-3xl font-bold text-ink">Cookies &amp; Local Storage</h2>
                <p className="mt-2">We use secure session cookies and browser local storage only to keep you signed in, remember your shopping bag and saved scents, and complete checkout. We do not load third-party advertising trackers on this website.</p>
              </div>
              <div>
                <h2 className="font-editorial text-3xl font-bold text-ink">Your Rights &amp; Contact</h2>
                <p className="mt-2">You may contact us to access, correct or delete your personal information (subject to keeping records required for completed orders). Reach us on <Link to="/contact" className="font-semibold text-gold underline underline-offset-2">our Contact page</Link>{config.contact.email ? <> or email <a href={`mailto:${config.contact.email}`} className="text-gold">{config.contact.email}</a></> : ''}.</p>
              </div>
            </>
          )}

          {kind === 'terms' && (
            <>
              <p>By browsing or placing an order on Ramat Essence Luxe, you agree to these Terms of Service. Ramat Essence Luxe operates as an online fragrance store serving customers across supported locations in Nigeria.</p>
              <div>
                <h2 className="font-editorial text-3xl font-bold text-ink">Products &amp; Honest Labelling</h2>
                <p className="mt-2">We sell luxury fragrance extraits, concentrated perfume oils, travel sprays and gift packaging under the Ramat Essence Luxe brand. Where a product is described as inspired by or referencing the scent character of well-known niche or designer fragrances, it is an independent Ramat Essence Luxe interpretation — it is <strong>not</strong> an original bottle produced or endorsed by the designer brand named.</p>
              </div>
              <div>
                <h2 className="font-editorial text-3xl font-bold text-ink">Pricing &amp; Orders</h2>
                <p className="mt-2">All prices are listed in Nigerian Naira (₦). The price you see for a selected size at checkout (plus the delivery fee shown for your delivery zone) is calculated on the server at the time you place your order. Placing an order reserves your items; payment must be completed through your chosen payment method (Paystack, bank transfer, or as arranged via WhatsApp).</p>
                <p className="mt-2">Placing an order does not require creating an account — guest checkout is always available.</p>
              </div>
              <div>
                <h2 className="font-editorial text-3xl font-bold text-ink">Payment Verification &amp; Stock</h2>
                <p className="mt-2">For bank transfers, orders are prepared once payment is confirmed (you can upload a transfer receipt directly on your order tracking page). Orders that are cancelled may have reserved stock returned to available inventory.</p>
              </div>
              <div>
                <h2 className="font-editorial text-3xl font-bold text-ink">Customer Care</h2>
                <p className="mt-2">If you experience any issue with your order, please contact us promptly via WhatsApp or <Link to="/contact" className="font-semibold text-gold underline underline-offset-2">our Contact page</Link> with your order number. Also review our <Link to="/delivery-returns" className="text-gold underline underline-offset-2">Delivery &amp; Returns Policy</Link>.</p>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
