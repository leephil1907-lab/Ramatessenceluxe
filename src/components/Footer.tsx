import React, { useState } from 'react';
import { Mail, MessageCircle, Plus, Minus, Send } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Link, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { PaymentBadges } from './PaymentBadges';

function SocialIcon({ name }: { name: 'instagram' | 'tiktok' | 'facebook' }) {
  if (name === 'instagram') return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" /></svg>;
  if (name === 'tiktok') return <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z" /></svg>;
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14C17.17 2.1 16.3 2 15.29 2 12.1 2 11 3.66 11 6.5v3H8v4h3v7.5h3V13.5z" /></svg>;
}

function FooterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border-t border-[#e8dfcd]">
      <summary className="flex min-h-[62px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
        {title}
        <span className="text-gold group-open:hidden" aria-hidden="true"><Plus size={19} strokeWidth={1.5} /></span>
        <span className="hidden text-gold group-open:block" aria-hidden="true"><Minus size={19} strokeWidth={1.5} /></span>
      </summary>
      <div className="grid gap-3 pb-5 text-sm text-stone-600">{children}</div>
    </details>
  );
}

export const Footer: React.FC = () => {
  const { config } = useStore();
  const whatsappNumber = config.contact.whatsappDigits || config.contact.whatsapp || '2349066197997';
  const email = config.contact.email || 'ramatluxeessence44@gmail.com';
  const googleUrl = config.social.googleBusiness || '';
  const [newsEmail, setNewsEmail] = useState('');
  const [newsState, setNewsState] = useState<{ sending: boolean; result: { ok: boolean; text: string } | null }>({ sending: false, result: null });

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsState({ sending: true, result: null });
    try {
      const res = await apiFetch<{ message?: string }>('/api/newsletter', { method: 'POST', body: { email: newsEmail } });
      setNewsState({ sending: false, result: { ok: true, text: res.message || 'Thank you. You are subscribed to Ramat Essence Luxe updates.' } });
      setNewsEmail('');
    } catch (err) {
      setNewsState({ sending: false, result: { ok: false, text: err instanceof Error ? err.message : 'Could not subscribe right now. Please try again.' } });
    }
  };

  const socials = [
    { key: 'instagram' as const, label: 'Instagram', url: config.social.instagram },
    { key: 'tiktok' as const, label: 'TikTok', url: config.social.tiktok },
    { key: 'facebook' as const, label: 'Facebook', url: config.social.facebook },
  ].filter((item) => item.url && /^https:\/\//i.test(item.url));

  const linkClass = 'transition hover:text-gold';
  const whatsapp = (message: string) => waLink(whatsappNumber, message);

  return (
    <footer className="bg-[#fcfbf8] text-ink">
      <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-12 sm:px-8 sm:pt-14 lg:px-10">
        <div className="max-w-2xl">
          <div className="flex items-center gap-3">
            <img src="/assets/brand/medallion.png" alt="Ramat Essence Luxe emblem" className="h-12 w-12 shrink-0 object-contain" />
            <div>
              <p className="font-editorial text-[25px] font-semibold leading-none tracking-[.035em] text-ink">RAMAT ESSENCE <span className="text-gold">LUXE</span></p>
              <p className="mt-2 text-[12px] text-stone-500">{config.brand.tagline || 'Smell Like Luxury. Feel Like Royalty.'}</p>
            </div>
          </div>
          <p className="mt-4 max-w-lg text-sm leading-6 text-stone-600">Signature fragrances and perfume oils, selected to make every moment memorable. Delivered across Nigeria.</p>
          <div className="mt-6 flex items-center gap-3">
            {socials.map((item) => (
              <a key={item.key} href={item.url} target="_blank" rel="noopener noreferrer" aria-label={item.label} title={item.label} className="flex h-11 w-11 items-center justify-center rounded-full border border-[#e5dcc9] bg-white text-gold transition hover:border-gold hover:bg-[#f7f3ea]">
                <SocialIcon name={item.key} />
              </a>
            ))}
          </div>
        </div>

        <form onSubmit={subscribe} className="mt-10 max-w-[900px] border-t border-[#e8dfcd] bg-[#f7f3ea] px-4 py-6 sm:px-6">
          <label htmlFor="footer-newsletter-email" className="mb-4 block text-[15px] font-semibold text-ink">Subscribe for exclusive offers</label>
          <div className="flex min-h-[62px] items-center gap-2 rounded-xl border border-[#d9ccb2] bg-white p-1.5">
            <input id="footer-newsletter-email" type="email" required value={newsEmail} onChange={(e) => setNewsEmail(e.target.value)} placeholder="Email address" className="min-w-0 flex-1 bg-transparent px-3 text-sm text-[#171717] outline-none placeholder:text-[#858585] sm:px-4" />
            <button type="submit" disabled={newsState.sending} className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-lg bg-ink px-5 text-sm font-semibold text-white transition hover:bg-[#4a4030] disabled:opacity-60 sm:px-7">
              <Send size={14} /> {newsState.sending ? 'Joining…' : 'Subscribe'}
            </button>
          </div>
          <p className="mt-3 text-xs leading-5 text-stone-500">By subscribing you agree with our <Link to="/privacy" className="underline underline-offset-2 hover:text-gold">Privacy Policy</Link>.</p>
          {newsState.result && <p role="status" className={`mt-3 text-xs ${newsState.result.ok ? 'text-emerald-300' : 'text-red-300'}`}>{newsState.result.text}</p>}
        </form>

        <div className="mt-12">
          <FooterGroup title="Contact Us">
            <a href={whatsapp('Hello Ramat Essence Luxe. I have a question.')} target="_blank" rel="noopener noreferrer" className={linkClass}>WhatsApp customer support</a>
            <a href={`mailto:${email}`} aria-label="Email Ramat Essence Luxe" title="Email Ramat Essence Luxe" className={linkClass}><Mail size={17} /></a>
            <Link to="/contact" className={linkClass}>Contact page</Link>
            {googleUrl && <a href={googleUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>Find us on Google Maps</a>}
          </FooterGroup>
          <FooterGroup title="Company Info">
            <Link to="/about" className={linkClass}>About Ramat Essence Luxe</Link>
            <Link to="/blog" className={linkClass}>Journal</Link>
            <Link to="/shop" className={linkClass}>Shop all fragrances</Link>
          </FooterGroup>
          <FooterGroup title="Help Center">
            <Link to="/discovery" className={linkClass}>Scent discovery guide</Link>
            <Link to="/account" className={linkClass}>My account and orders</Link>
            <Link to="/contact" className={linkClass}>Get help with an order</Link>
          </FooterGroup>
          <FooterGroup title="Returns & Warranty">
            <Link to="/delivery-returns" className={linkClass}>Delivery, returns and order policy</Link>
          </FooterGroup>
          <FooterGroup title="Customer Service">
            <a href={whatsapp('Hello Ramat Essence Luxe. I need help with an order.')} target="_blank" rel="noopener noreferrer" className={linkClass}>Chat with us on WhatsApp</a>
            <Link to="/contact" className={linkClass}>Customer support</Link>
            <Link to="/delivery-returns" className={linkClass}>Delivery information</Link>
          </FooterGroup>
        </div>

        <div className="mt-12 flex flex-wrap gap-x-5 gap-y-3 text-xs text-stone-600">
          <Link to="/terms" className="underline underline-offset-2 hover:text-gold">Terms &amp; Conditions</Link>
          <Link to="/privacy" className="underline underline-offset-2 hover:text-gold">Privacy Policy</Link>
          <Link to="/delivery-returns" className="underline underline-offset-2 hover:text-gold">Delivery &amp; Returns</Link>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#e8dfcd] pt-6">
          <div className="text-xs leading-6 text-stone-500">
            <p>Ramat Essence Luxe</p>
            <p>© {new Date().getFullYear()} Ramat Essence Luxe. All rights reserved.</p>
          </div>
          <PaymentBadges className="[&_div]:border-[#e5dcc9]" />
        </div>
      </div>
    </footer>
  );
};
