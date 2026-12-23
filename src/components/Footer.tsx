import React, { useState } from 'react';
import { Mail, MapPin, MessageCircle, Send, Sparkles } from 'lucide-react';
import { apiFetch, formatNgn } from '../lib/api';
import { Link, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { CacBadge } from './CacBadge';
import { PaymentBadges } from './PaymentBadges';

function SocialIcon({ name }: { name: 'instagram' | 'tiktok' | 'facebook' }) {
  if (name === 'instagram') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  if (name === 'tiktok') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z" />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14C17.17 2.1 16.3 2 15.29 2 12.1 2 11 3.66 11 6.5v3H8v4h3v7.5h3V13.5z" />
    </svg>
  );
}

export const Footer: React.FC = () => {
  const { config } = useStore();
  const whatsappNumber = config.contact.whatsappDigits || config.contact.whatsapp || '2349066197997';
  const email = config.contact.email || 'ramatluxeessence44@gmail.com';
  const googleUrl = config.social.googleBusiness || '';
  const freeThreshold = Number(config.delivery?.freeShippingThresholdNgn || 0);
  const firstZoneEta = Array.isArray(config.delivery?.zones) ? config.delivery.zones[0]?.eta : '';

  const [newsEmail, setNewsEmail] = useState('');
  const [newsState, setNewsState] = useState<{ sending: boolean; result: { ok: boolean; text: string } | null }>({ sending: false, result: null });
  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsState({ sending: true, result: null });
    try {
      const res = await apiFetch<{ message?: string }>('/api/newsletter', { method: 'POST', body: { email: newsEmail } });
      setNewsState({ sending: false, result: { ok: true, text: res.message || 'Thank you! You are on the list for private releases and restock updates.' } });
      setNewsEmail('');
    } catch (err) {
      setNewsState({ sending: false, result: { ok: false, text: err instanceof Error ? err.message : 'Could not subscribe right now. Please try again.' } });
    }
  };

  const categoryLinks = [
    { label: 'Perfume Oils', to: '/shop?category=Perfume%20Oils' },
    { label: 'Eau de Parfum', to: '/shop?category=Eau%20de%20Parfum' },
    { label: 'Discovery Sets', to: '/shop?category=Discovery%20Sets' },
    { label: 'Shop All Scents', to: '/shop' },
  ];

  const shopLinks = [
    { label: 'Scent Discovery Guide', to: '/discovery' },
    { label: 'Customer Reviews', to: '/reviews' },
    { label: 'About the House', to: '/about' },
    { label: 'Contact Us', to: '/contact' },
  ];

  const socialItems = [
    { key: 'instagram' as const, label: 'Instagram', url: config.social.instagram },
    { key: 'tiktok' as const, label: 'TikTok', url: config.social.tiktok },
    { key: 'facebook' as const, label: 'Facebook', url: config.social.facebook },
  ].filter((s) => s.url && /^https:\/\//i.test(s.url));

  return (
    <footer className="border-t border-[#e8dfcd] bg-[#fcfbf8] text-ink">
      {/* Creative closing note — replaces plain newsletter box, compact & memorable */}
      <div className="border-b border-[#eee6d6] bg-[#f7f3ea]">
        <div className="mx-auto flex max-w-[1340px] flex-col items-start justify-between gap-4 px-4 py-5 sm:px-8 sm:py-6 md:flex-row md:items-center lg:px-10">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.24em] text-gold">
              <Sparkles size={12} /> {config.brand.slogan || 'Evoke the essence of uniqueness'}
            </p>
            <p className="mt-1.5 font-editorial text-xl italic leading-snug text-ink sm:text-2xl">
              “A quiet drop on warm skin today — a question in the room tomorrow: what are you wearing?”
            </p>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              Rich perfume oils made to stay close, last long and tell your story softly. Need help choosing a blend? We’ll match you personally.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link to="/shop?category=Perfume%20Oils" className="btn-obsidian inline-flex items-center justify-center rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider">
              Shop Perfume Oils
            </Link>
            <a
              href={waLink(whatsappNumber, 'Hello Ramat Essence Luxe! Please help me choose a perfume oil that suits me.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#d9ccb2] bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-ink transition hover:border-gold hover:bg-[#fbf8f1]"
            >
              <MessageCircle size={14} className="text-[#1d8a54]" /> Scent Match on WhatsApp
            </a>
          </div>
        </div>
        <form onSubmit={subscribe} className="mx-auto mt-5 w-full max-w-[1340px] border-t border-[#e8dfca] px-4 pt-5 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-editorial text-lg font-bold text-ink">Join the Inner Circle</p>
              <p className="mt-0.5 text-xs leading-relaxed text-stone-600">Private releases, restock alerts and reseller offers — straight to your inbox. No spam.</p>
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <label className="sr-only" htmlFor="footer-newsletter-email">Email address</label>
              <input
                id="footer-newsletter-email"
                type="email"
                required
                value={newsEmail}
                onChange={(e) => setNewsEmail(e.target.value)}
                placeholder="Your email address"
                className="min-w-0 flex-1 rounded-full border border-[#d9ccb2] bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-gold sm:w-64"
              />
              <button type="submit" disabled={newsState.sending} className="btn-obsidian inline-flex shrink-0 items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider disabled:opacity-60">
                <Send size={13} /> {newsState.sending ? 'Joining…' : 'Join'}
              </button>
            </div>
          </div>
          {newsState.result && (
            <p className={`mt-2.5 text-xs font-semibold ${newsState.result.ok ? 'text-emerald-800' : 'text-red-700'}`} role="status">
              {newsState.result.text}
            </p>
          )}
        </form>
      </div>

      {/* Compact link & trust columns */}
      <div className="mx-auto max-w-[1340px] px-4 pt-6 pb-10 sm:px-8 lg:px-10">
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-12 md:gap-8">
          <div className="col-span-2 md:col-span-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5">
                <img src="/assets/brand/medallion.png" alt="" className="h-11 w-11 shrink-0 rounded-full object-contain" />
                <div>
                  <p className="font-editorial text-xl font-bold leading-none text-ink">Ramat Essence <span className="italic text-gold">Luxe</span></p>
                  <p className="mt-1 text-[11px] italic text-stone-500">{config.brand.tagline || 'Smell Like Luxury. Feel Like Royalty.'}</p>
                </div>
              </div>
              <CacBadge compact tone="white" />
            </div>

            <p className="mt-3 max-w-md text-xs leading-relaxed text-stone-600">
              Ramat Essence Luxe perfume oils, retail and wholesale. Order on WhatsApp for delivery in Nigeria.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {socialItems.map((s) => (
                <a
                  key={s.key}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  title={s.label}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e5dcc9] bg-white text-gold transition hover:border-gold hover:bg-[#f5efe2]"
                >
                  <SocialIcon name={s.key} />
                </a>
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Shop</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs">
              {categoryLinks.map((l) => (
                <li key={l.label}><Link to={l.to} className="text-stone-700 transition hover:text-gold">{l.label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Explore</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs">
              {shopLinks.map((l) => (
                <li key={l.label}><Link to={l.to} className="text-stone-700 transition hover:text-gold">{l.label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="col-span-2 md:col-span-3">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Get in Touch</h3>
            <div className="mt-2.5 space-y-2 text-xs">
              <a href={`mailto:${email}`} className="flex items-center gap-2 font-medium text-stone-700 transition hover:text-gold">
                <Mail size={13} className="shrink-0 text-gold" /> <span className="break-all">{email}</span>
              </a>
              <a
                href={waLink(whatsappNumber, 'Hello Ramat Essence Luxe!')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 font-semibold text-ink transition hover:text-gold"
              >
                <MessageCircle size={13} className="shrink-0 text-[#1d8a54]" /> WhatsApp: 0906 619 7997
              </a>
              {googleUrl && (
                <a href={googleUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-semibold text-ink transition hover:text-gold">
                  <MapPin size={13} className="shrink-0 text-gold" /> Find us on Google Maps — Ibafo, Ogun State
                </a>
              )}
            </div>
            <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">Payment Options</p>
            <PaymentBadges className="mt-2" />
          </div>
        </div>

        {/* Trust stats */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#ece4d4] pt-5 text-center lg:grid-cols-4">
          <div>
            <p className="font-editorial text-lg font-bold text-ink">{freeThreshold > 0 ? formatNgn(freeThreshold) : '—'}</p>
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">Free delivery from</p>
          </div>
          <div>
            <p className="font-editorial text-lg font-bold text-ink">{firstZoneEta || 'Nationwide'}</p>
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">Lagos delivery usually</p>
          </div>
          <div>
            <p className="font-editorial text-lg font-bold text-ink">Paystack &amp; Bank</p>
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">Secure payment options</p>
          </div>
          <div>
            <p className="font-editorial text-lg font-bold text-ink">
              {googleUrl ? (
                <a href={googleUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-gold/50 underline-offset-4 transition hover:text-gold">Google Maps</a>
              ) : 'Ibafo, Ogun'}
            </p>
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">Find our store</p>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#ece4d4] pt-4 pr-16 text-[11px] text-stone-500 sm:pr-0">
          <p>© {new Date().getFullYear()} Ramat Essence Luxe — Smell Like Luxury. Feel Like Royalty.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/privacy" className="hover:text-gold">Privacy</Link>
            <Link to="/terms" className="hover:text-gold">Terms</Link>
            <Link to="/delivery-returns" className="hover:text-gold">Delivery &amp; Returns</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
