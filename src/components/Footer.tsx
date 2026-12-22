import React, { useState } from 'react';
import { Mail, MessageCircle, Send } from 'lucide-react';
import { Link, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { apiFetch } from '../lib/api';
import { CacBadge } from './CacBadge';

function SocialIcon({ name }: { name: 'instagram' | 'tiktok' | 'facebook' }) {
  if (name === 'instagram') {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  if (name === 'tiktok') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14C17.17 2.1 16.3 2 15.29 2 12.1 2 11 3.66 11 6.5v3H8v4h3v7.5h3V13.5z" />
    </svg>
  );
}

export const Footer: React.FC = () => {
  const { config } = useStore();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const categoryLinks = [
    { label: 'Eau de Parfum', to: '/shop?category=Eau%20de%20Parfum' },
    { label: 'Perfume Oils', to: '/shop?category=Perfume%20Oils' },
    { label: 'Gift & Discovery Boxes', to: '/shop?category=Discovery%20Sets' },
    { label: 'Shop All Fragrances', to: '/shop' },
  ];

  const shopLinks = [
    { label: 'Shop All Scents', to: '/shop' },
    { label: 'Discovery Guide', to: '/discovery' },
    { label: 'Client Reviews', to: '/reviews' },
    { label: 'About Us', to: '/about' },
    { label: 'Contact & Track', to: '/contact' },
  ];

  const socialItems = [
    { key: 'instagram' as const, label: 'Instagram', url: config.social.instagram },
    { key: 'tiktok' as const, label: 'TikTok', url: config.social.tiktok },
    { key: 'facebook' as const, label: 'Facebook', url: config.social.facebook },
  ].filter((s) => s.url && /^https:\/\//i.test(s.url));

  const submitNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await apiFetch<{ message?: string }>('/api/newsletter', { method: 'POST', body: { email: email.trim() } });
      setStatus({ kind: 'ok', text: res.message || 'You are subscribed!' });
      setEmail('');
    } catch (err) {
      setStatus({ kind: 'err', text: err instanceof Error ? err.message : 'Could not subscribe right now.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="border-t-[3px] border-[#f7bf17] bg-[#fffdf8] text-ink">
      <div className="mx-auto max-w-[1340px] px-4 py-6 sm:px-8 sm:py-10">
        {/* Compact newsletter strip */}
        <div className="rounded-2xl border border-[#ecd79f] bg-gradient-to-r from-[#fff3c8] via-[#fff9e9] to-[#fff3c8] px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            <div className="min-w-0">
              <h2 className="font-editorial text-xl font-bold leading-tight text-ink sm:text-2xl">
                {config.brand.tagline || 'Smell Like Luxury. Feel Like Royalty.'}
              </h2>
              <p className="mt-0.5 text-xs text-stone-600">Join our list for new arrivals, restock alerts and private offers.</p>
            </div>
            <form onSubmit={submitNewsletter} className="w-full lg:max-w-md">
              <div className="flex items-center gap-2 rounded-full border border-[#e2c980] bg-white p-1 shadow-sm">
                <Mail size={15} className="ml-2.5 shrink-0 text-gold" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  aria-label="Email address for newsletter"
                  className="min-w-0 flex-1 bg-transparent py-2 text-xs text-ink outline-none placeholder:text-stone-400 sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-gold inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider sm:px-4"
                >
                  <Send size={11} /> {submitting ? '...' : 'Join'}
                </button>
              </div>
              {status && <p className={`mt-1.5 text-xs ${status.kind === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>{status.text}</p>}
            </form>
          </div>
        </div>

        {/* Short link & trust row */}
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:mt-8 md:grid-cols-12 md:gap-8">
          <div className="col-span-2 md:col-span-6 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-4 md:block">
              <div className="flex items-center gap-2.5">
                <img src="/assets/brand/medallion.png" alt="" className="h-10 w-10 rounded-full object-contain" />
                <div>
                  <p className="font-editorial text-lg font-bold leading-none text-ink">Ramat Essence Luxe</p>
                  <p className="mt-1 text-[11px] text-stone-500">{config.brand.slogan}</p>
                </div>
              </div>
              <CacBadge tone="cream" className="!rounded-full !py-1" />
            </div>

            <p className="mt-3 max-w-md text-xs leading-relaxed text-stone-600">
              A proudly Nigerian fragrance house crafting rich perfume oils, signature sprays and gift sets — delivered nationwide, with free delivery on orders above ₦120,000.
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
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e7d29c] bg-white text-gold transition hover:bg-amber hover:text-ink"
                >
                  <SocialIcon name={s.key} />
                </a>
              ))}
              <a
                href={waLink(config.contact.whatsapp, 'Hello Ramat Essence Luxe!')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#fff5d1] px-3 py-1.5 text-[11px] font-bold text-ink transition hover:bg-amber"
              >
                <MessageCircle size={13} className="text-[#159947]" /> WhatsApp Us
              </a>
            </div>
          </div>

          <div className="md:col-span-3 lg:col-span-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Shop</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs">
              {categoryLinks.map((l) => (
                <li key={l.label}><Link to={l.to} className="text-stone-700 transition hover:text-gold">{l.label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 lg:col-span-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Explore</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs">
              {shopLinks.map((l) => (
                <li key={l.label}><Link to={l.to} className="text-stone-700 transition hover:text-gold">{l.label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="col-span-2 md:col-span-12 lg:col-span-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border border-[#f1e5ca] bg-white px-3.5 py-2.5 text-xs text-stone-600 lg:block lg:space-y-1.5 lg:py-3">
              <a href={`mailto:${config.contact.email || 'ramatluxeessence44@gmail.com'}`} className="inline-flex items-center gap-1.5 font-medium text-ink hover:text-gold">
                <Mail size={12} className="text-gold" /> {config.contact.email || 'ramatluxeessence44@gmail.com'}
              </a>
              <p className="text-[11px] text-stone-500">Mon–Sat · Bank Transfer & Paystack · Nationwide Dispatch</p>
            </div>
          </div>
        </div>

        {/* Bottom bar — 1 short line */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[#f0e4c8] pt-3.5 text-[11px] text-stone-500">
          <p>© {new Date().getFullYear()} Ramat Essence Luxe. All rights reserved.</p>
          <div className="flex items-center gap-3">
            <Link to="/privacy" className="hover:text-gold">Privacy</Link>
            <Link to="/terms" className="hover:text-gold">Terms</Link>
            <Link to="/delivery-returns" className="hover:text-gold">Delivery & Returns</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
