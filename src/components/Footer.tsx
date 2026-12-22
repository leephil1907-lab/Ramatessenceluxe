import React, { useMemo, useState } from 'react';
import { Mail, MapPin, MessageCircle, ShieldCheck } from 'lucide-react';
import { Link, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { apiFetch } from '../lib/api';

function SocialIcon({ name }: { name: 'instagram' | 'tiktok' | 'facebook' }) {
  if (name === 'instagram') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  if (name === 'tiktok') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14C17.17 2.1 16.3 2 15.29 2 12.1 2 11 3.66 11 6.5v3H8v4h3v7.5h3V13.5z" />
    </svg>
  );
}

export const Footer: React.FC = () => {
  const { products, config } = useStore();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const categoryLinks = useMemo(() => {
    const seen: string[] = [];
    for (const p of products) {
      if (p.category && !seen.includes(p.category)) seen.push(p.category);
      if (seen.length >= 4) break;
    }
    if (!seen.length) return ['Eau de Parfum', 'Perfume Oils', 'Travel Sprays', 'Discovery Sets'];
    return seen;
  }, [products]);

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
      setStatus({ kind: 'ok', text: res.message || 'Thank you! You are subscribed.' });
      setEmail('');
    } catch (err) {
      setStatus({ kind: 'err', text: err instanceof Error ? err.message : 'Could not subscribe right now.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-obsidian text-white">
      {/* Single clean newsletter strip */}
      <div className="border-b border-white/10 bg-[#1b1612]">
        <div className="mx-auto max-w-[1360px] px-5 py-8 sm:px-8 lg:px-10">
          <div className="flex flex-col items-start justify-between gap-5 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h3 className="font-editorial text-2xl font-semibold text-white sm:text-[28px]">Join the Ramat Inner Circle</h3>
              <p className="mt-1 text-xs leading-relaxed text-white/60 sm:text-sm">
                Be first to hear about new releases, restocks and private offers. No noise — just luxury.
              </p>
            </div>
            <form onSubmit={submitNewsletter} className="w-full max-w-md">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  aria-label="Email address for newsletter"
                  className="min-w-0 flex-1 border border-white/20 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none focus:border-amber"
                />
                <button type="submit" disabled={submitting} className="btn-gold shrink-0 px-6 py-3 text-xs font-bold uppercase tracking-widest">
                  {submitting ? 'Joining…' : 'Subscribe'}
                </button>
              </div>
              {status && (
                <p className={`mt-2 text-xs ${status.kind === 'ok' ? 'text-amber' : 'text-red-300'}`}>{status.text}</p>
              )}
            </form>
          </div>
        </div>
      </div>

      {/* 4 aligned, balanced columns */}
      <div className="mx-auto max-w-[1360px] px-5 py-12 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-12">
          <div>
            <Link to="/" className="inline-flex items-center gap-4">
              <img src="/assets/brand/medallion.png" alt="Ramat Essence Luxe emblem" className="h-16 w-16 shrink-0 object-contain drop-shadow-[0_4px_14px_rgba(247,191,23,0.2)] sm:h-20 sm:w-20" />
              <span className="font-editorial text-2xl font-bold leading-tight text-white sm:text-[28px]">{config.brand.name}</span>
            </Link>
            <p className="mt-4 font-editorial text-lg italic text-gold-soft">“{config.brand.tagline}”</p>
            {config.brand.cacLabel && (
              <p className="mt-3 inline-flex items-center gap-1.5 border border-gold/30 bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold text-gold-soft">
                <ShieldCheck size={12} className="text-amber" /> {config.brand.cacLabel}
              </p>
            )}
            <p className="mt-2 text-xs leading-relaxed text-white/60">
              Concentrated perfume oils, rich extraits and curated gift sets — crafted with intention and priced transparently in Naira.
            </p>
            {socialItems.length > 0 && (
              <div className="mt-5 flex items-center gap-2.5">
                {socialItems.map((s) => (
                  <a
                    key={s.key}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={s.label}
                    title={s.label}
                    className="flex h-10 w-10 items-center justify-center border border-white/15 text-gold-soft transition hover:border-amber hover:bg-amber hover:text-obsidian"
                  >
                    <SocialIcon name={s.key} />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-[0.22em] text-gold">The Collection</h4>
            <ul className="mt-5 space-y-3 text-sm text-white/70">
              <li><Link to="/shop" className="transition hover:text-amber">Shop All Fragrances</Link></li>
              {categoryLinks.map((cat) => (
                <li key={cat}>
                  <Link to={`/shop?category=${encodeURIComponent(cat)}`} className="transition hover:text-amber">{cat}</Link>
                </li>
              ))}
              <li><Link to="/discovery" className="transition hover:text-amber">Scent Discovery</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-[0.22em] text-gold">The House</h4>
            <ul className="mt-5 space-y-3 text-sm text-white/70">
              <li><Link to="/about" className="transition hover:text-amber">Our Story</Link></li>
              <li><Link to="/reviews" className="transition hover:text-amber">Customer Reviews</Link></li>
              <li><Link to="/blog" className="transition hover:text-amber">The Journal</Link></li>
              <li><Link to="/order-success" className="transition hover:text-amber">Track an Order</Link></li>
              <li><Link to="/contact" className="transition hover:text-amber">Contact Us</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-[0.22em] text-gold">Care &amp; Legal</h4>
            <ul className="mt-5 space-y-3 text-sm text-white/70">
              <li><Link to="/delivery-returns" className="transition hover:text-amber">Delivery &amp; Returns</Link></li>
              <li><Link to="/privacy" className="transition hover:text-amber">Privacy Policy</Link></li>
              <li><Link to="/terms" className="transition hover:text-amber">Terms of Service</Link></li>
            </ul>
            <div className="mt-5 space-y-2.5 text-xs text-white/65">
              {config.contact.whatsappDigits && (
                <a
                  href={waLink(config.contact.whatsappDigits)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 transition hover:text-amber"
                >
                  <MessageCircle size={13} className="shrink-0 text-gold" />
                  WhatsApp: {config.contact.whatsappDisplay || config.contact.whatsapp}
                </a>
              )}
              {config.contact.email && (
                <a href={`mailto:${config.contact.email}`} className="flex items-center gap-2 break-all transition hover:text-amber">
                  <Mail size={13} className="shrink-0 text-gold" />
                  {config.contact.email}
                </a>
              )}
              <div className="flex items-start gap-2 leading-relaxed text-white/55">
                <MapPin size={13} className="mt-0.5 shrink-0 text-gold" />
                <span>Online store · Nationwide delivery across supported locations in Nigeria</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-11 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-center text-[11px] leading-relaxed text-white/45 md:flex-row md:text-left">
          <p>© {new Date().getFullYear()} Ramat Essence Luxe. All rights reserved. Online-only fragrance house · Priced in Nigerian Naira (NGN ₦).</p>
          <p className="max-w-xl md:text-right">Designer-inspired scents are independent Ramat Essence Luxe interpretations, not original designer-brand bottles.</p>
        </div>
      </div>
    </footer>
  );
};
