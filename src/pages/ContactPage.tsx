import React, { useState } from 'react';
import { Clock, Mail, MessageCircle, Send, ShieldCheck, Store } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Link, waLink } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';
import { VERIFIED_SOCIAL } from '../lib/brandDefaults';
import { CacBadge } from '../components/CacBadge';

export const ContactPage: React.FC = () => {
  const { config } = useStore();
  usePageMeta('Contact Us — Ramat Essence Luxe', 'Reach Ramat Essence Luxe on WhatsApp, email or our online contact form. Visit us in Ibafo, Ogun State or order online for nationwide delivery in Nigeria.');

  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [state, setState] = useState<{ sending: boolean; result: { ok: boolean; text: string } | null }>({ sending: false, result: null });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ sending: true, result: null });
    try {
      const res = await apiFetch<{ message: string }>('/api/contact', { method: 'POST', body: form });
      setState({ sending: false, result: { ok: true, text: res.message || 'Thank you! Your message has been received.' } });
      setForm({ name: '', email: '', phone: '', message: '' });
    } catch (err) {
      setState({ sending: false, result: { ok: false, text: err instanceof Error ? err.message : 'Could not send your message right now.' } });
    }
  };

  return (
    <div>
      <section className="bg-gradient-to-br from-[#fff4cf] via-[#fffaf0] to-white text-ink border-b border-[#efdfba] px-5 py-14 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-[1360px]">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-gold">We Are Here to Help</p>
          <h1 className="mt-4 font-editorial text-5xl font-bold sm:text-6xl">Concierge &amp; Customer Care</h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
            Questions about a scent, a bulk order, or tracking an existing purchase? Message us on WhatsApp for the fastest reply, or send a message using the form below.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1360px] px-5 py-14 sm:px-8 lg:px-10">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {config.contact.whatsappDigits && (
              <a
                href={waLink(config.contact.whatsappDigits, 'Hello Ramat Essence Luxe, I would like to make an enquiry.')}
                target="_blank"
                rel="noreferrer"
                className="flex items-start gap-4 border border-emerald-200 bg-emerald-50 p-6 transition hover:border-emerald-400"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-emerald-600 text-white">
                  <MessageCircle size={22} />
                </div>
                <div>
                  <h2 className="font-editorial text-2xl font-bold text-ink">WhatsApp Concierge</h2>
                  <p className="mt-1 text-sm font-semibold text-emerald-800">{config.contact.whatsappDisplay || config.contact.whatsapp}</p>
                  <p className="mt-1 text-xs text-stone-600">Fastest for order support, scent advice &amp; price sheets</p>
                </div>
              </a>
            )}

            <div className="flex items-start gap-4 border border-sand bg-cream p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-white text-gold">
                <Mail size={22} />
              </div>
              <div className="min-w-0">
                <h2 className="font-editorial text-2xl font-bold text-ink">Email Us</h2>
                <a href={`mailto:${config.contact.email || 'ramatluxeessence44@gmail.com'}`} className="mt-1 block break-all text-sm font-semibold text-ink hover:text-gold">
                  {config.contact.email || 'ramatluxeessence44@gmail.com'}
                </a>
                <p className="mt-1.5 text-[11px] text-stone-500">Our one official email address for orders and enquiries.</p>
              </div>
            </div>

            <div className="flex items-start gap-4 border border-gold-soft/60 bg-[#fbf7ef] p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-white text-gold">
                <ShieldCheck size={22} />
              </div>
              <div>
                <CacBadge tone="cream" />
                <p className="mt-2.5 text-xs leading-relaxed text-stone-600">
                  Registered with Nigeria’s Corporate Affairs Commission (CAC) under RAMAT_ESSENCE-LUXE (since 19 Dec 2024).
                </p>
              </div>
            </div>

            <div className="border border-sand bg-white p-6">
              <h2 className="font-editorial text-2xl font-bold text-ink">Our Official Social Pages</h2>
              <p className="mt-1 text-xs text-stone-500">Follow only our verified handles below.</p>
              <ul className="mt-4 space-y-2.5 text-xs font-semibold">
                <li>
                  <a href={config.social.instagram || VERIFIED_SOCIAL.instagram} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-sm bg-cream px-3.5 py-3 text-ink transition hover:text-gold">
                    <span>Instagram</span><span className="font-mono text-[11px] font-normal text-stone-600">@ramatessenceluxe</span>
                  </a>
                </li>
                <li>
                  <a href={config.social.tiktok || VERIFIED_SOCIAL.tiktok} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-sm bg-cream px-3.5 py-3 text-ink transition hover:text-gold">
                    <span>TikTok</span><span className="font-mono text-[11px] font-normal text-stone-600">@ramatesseceluxe</span>
                  </a>
                </li>
                <li>
                  <a href={config.social.facebook || VERIFIED_SOCIAL.facebook} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-sm bg-cream px-3.5 py-3 text-ink transition hover:text-gold">
                    <span>Facebook</span><span className="font-normal text-stone-600">Ramat Essence Luxe</span>
                  </a>
                </li>
                <li>
                  <a href={config.social.googleBusiness || VERIFIED_SOCIAL.googleBusiness} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-sm bg-cream px-3.5 py-3 text-ink transition hover:text-gold">
                    <span>Google Business Profile</span><span className="font-normal text-stone-600">Ibafo, Ogun State ↗</span>
                  </a>
                </li>
              </ul>
            </div>

            <div className="flex items-start gap-4 border border-sand bg-paper p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-cream text-gold">
                <Clock size={22} />
              </div>
              <div>
                <h2 className="font-editorial text-2xl font-bold text-ink">Support Hours</h2>
                <p className="mt-1 text-sm text-stone-700">{config.contact.supportHours}</p>
              </div>
            </div>

            <div className="flex items-start gap-4 border border-sand bg-paper p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-cream text-gold">
                <Store size={22} />
              </div>
              <div>
                <h2 className="font-editorial text-2xl font-bold text-ink">Visit Us in Ibafo, Ogun State</h2>
                <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
                  Bankola Plaza, Opposite Orita Aje, beside Strong Tower Hospital, Ibafo 110113, Ogun State.
                </p>
                <p className="mt-1.5 text-xs font-semibold text-stone-700">Open 24 hours · Closed Sundays</p>
                <a href={config.social.googleBusiness || VERIFIED_SOCIAL.googleBusiness} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-gold underline underline-offset-4 transition hover:text-ink">
                  Get directions on Google Maps →
                </a>
                <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
                  You can also order online for delivery anywhere in Nigeria.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={submit} className="border border-sand bg-cream p-6 sm:p-9 lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">Send a Message</p>
            <h2 className="mt-2 font-editorial text-3xl font-bold text-ink sm:text-4xl">How Can We Help You?</h2>
            <p className="mt-2 text-xs text-stone-500">Your message is saved directly to our customer care inbox so nothing gets lost.</p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-ink">
                Full Name *
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-2 w-full border border-[#dfd5c3] bg-white px-4 py-3 text-sm font-normal outline-none focus:border-gold" />
              </label>
              <label className="block text-xs font-semibold text-ink">
                Email Address *
                <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-2 w-full border border-[#dfd5c3] bg-white px-4 py-3 text-sm font-normal outline-none focus:border-gold" />
              </label>
              <label className="block text-xs font-semibold text-ink sm:col-span-2">
                Phone / WhatsApp Number (optional)
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-2 w-full border border-[#dfd5c3] bg-white px-4 py-3 text-sm font-normal outline-none focus:border-gold" />
              </label>
              <label className="block text-xs font-semibold text-ink sm:col-span-2">
                Your Message *
                <textarea required minLength={5} rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="mt-2 w-full border border-[#dfd5c3] bg-white px-4 py-3 text-sm font-normal outline-none focus:border-gold" placeholder="Tell us how we can help..." />
              </label>
            </div>

            {state.result && (
              <div className={`mt-5 border px-4 py-3 text-sm ${state.result.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-800'}`}>
                {state.result.text}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <button type="submit" disabled={state.sending} className="btn-gold inline-flex items-center gap-2 px-8 py-4 text-xs font-bold uppercase tracking-widest">
                <Send size={14} /> {state.sending ? 'Sending…' : 'Send Message'}
              </button>
              <Link to="/order-success" className="text-xs font-semibold text-stone-600 underline underline-offset-4 hover:text-gold">
                Looking for an order? Track it here →
              </Link>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
};
