import React, { useEffect, useMemo, useState } from 'react';
import { Mail, RefreshCw, Search, Send } from 'lucide-react';
import type { ContactMessage, WholesaleInquiry } from '../../lib/types';
import { adminFetch, dateTime, money } from '../adminApi';
import { Modal, StatusBadge } from '../components/Modal';
import { EmailComposerModal } from '../components/EmailComposerModal';

interface CustomerRow {
  email: string;
  name: string;
  phone: string;
  ordersCount: number;
  spentNgn: number;
  lastOrderAt: string;
}

type InboxSubTab = 'customers' | 'messages' | 'wholesale';

export const InboxTab: React.FC<{ initialSubTab?: InboxSubTab }> = ({ initialSubTab = 'customers' }) => {
  const [subTab, setSubTab] = useState<InboxSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [wholesale, setWholesale] = useState<WholesaleInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');

  const [detailMsg, setDetailMsg] = useState<ContactMessage | null>(null);
  const [replyTarget, setReplyTarget] = useState<{ to: string; subject: string; message: string } | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setErr('');
    try {
      const [c, m, w] = await Promise.all([
        adminFetch<{ customers: CustomerRow[] }>('/api/admin/customers'),
        adminFetch<{ messages: ContactMessage[] }>('/api/admin/contact-messages'),
        adminFetch<{ inquiries: WholesaleInquiry[] }>('/api/admin/wholesale'),
      ]);
      setCustomers(c.customers || []);
      setMessages(m.messages || []);
      setWholesale(w.inquiries || []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load customer inbox data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const filteredCustomers = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter((c) => `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(term));
  }, [customers, q]);

  const filteredMessages = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return messages;
    return messages.filter((m) => `${m.name} ${m.email} ${m.message}`.toLowerCase().includes(term));
  }, [messages, q]);

  const filteredWholesale = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return wholesale;
    return wholesale.filter((w) => `${w.customerName} ${w.customerEmail} ${w.message}`.toLowerCase().includes(term));
  }, [wholesale, q]);

  const updateMsgStatus = async (id: string, status: string) => {
    try {
      await adminFetch(`/api/admin/contact-messages/${id}`, { method: 'PATCH', body: { status } });
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
      if (detailMsg && detailMsg.id === id) setDetailMsg({ ...detailMsg, status });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update message status.');
    }
  };

  const updateWholesaleStatus = async (id: string, status: string) => {
    try {
      await adminFetch(`/api/admin/wholesale/${id}`, { method: 'PATCH', body: { status } });
      setWholesale((prev) => prev.map((w) => (w.id === id ? { ...w, status } : w)));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update wholesale status.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-3xl font-bold text-ink">Customers &amp; Inbox</h2>
          <p className="text-xs text-stone-500">Customer order profiles, contact messages and wholesale enquiries — all stored in PostgreSQL.</p>
        </div>
        <button type="button" onClick={loadAll} className="inline-flex items-center gap-2 border border-[#ddd2be] bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:border-gold">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {err && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{err}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setSubTab('customers')} className={`px-4 py-2.5 text-xs font-bold transition ${subTab === 'customers' ? 'bg-obsidian text-amber' : 'bg-white text-stone-700 ring-1 ring-sand'}`}>
            Customers ({customers.length})
          </button>
          <button type="button" onClick={() => setSubTab('messages')} className={`px-4 py-2.5 text-xs font-bold transition ${subTab === 'messages' ? 'bg-obsidian text-amber' : 'bg-white text-stone-700 ring-1 ring-sand'}`}>
            Messages ({messages.filter((m) => m.status === 'new').length} new / {messages.length})
          </button>
          <button type="button" onClick={() => setSubTab('wholesale')} className={`px-4 py-2.5 text-xs font-bold transition ${subTab === 'wholesale' ? 'bg-obsidian text-amber' : 'bg-white text-stone-700 ring-1 ring-sand'}`}>
            Wholesale ({wholesale.filter((w) => w.status === 'new').length} new / {wholesale.length})
          </button>
        </div>
        <div className="relative mb-2 w-full max-w-xs sm:mb-0">
          <Search size={14} className="absolute top-1/2 left-3 -translate-y-1/2 text-stone-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="w-full border border-[#e3dac7] bg-white py-2 pr-3 pl-8 text-xs outline-none focus:border-gold" />
        </div>
      </div>

      {loading ? (
        <p className="py-16 text-center text-xs text-stone-500">Loading…</p>
      ) : subTab === 'customers' ? (
        filteredCustomers.length === 0 ? (
          <div className="border border-sand bg-white p-12 text-center text-sm text-stone-500">No customer records match yet.</div>
        ) : (
          <div className="overflow-x-auto border border-sand bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-cream text-[11px] uppercase tracking-wider text-stone-500">
                <tr><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Orders</th><th className="px-4 py-3">Paid Spent</th><th className="px-4 py-3">Last Order</th><th className="px-4 py-3 text-right">Contact</th></tr>
              </thead>
              <tbody className="divide-y divide-sand">
                {filteredCustomers.map((c) => (
                  <tr key={c.email} className="hover:bg-cream/50">
                    <td className="px-4 py-3">
                      <p className="font-bold text-ink">{c.name || 'Customer'}</p>
                      <p className="text-[11px] text-stone-500">{c.email}</p>
                    </td>
                    <td className="px-4 py-3">{c.phone || '—'}</td>
                    <td className="px-4 py-3 font-semibold">{c.ordersCount}</td>
                    <td className="px-4 py-3 font-bold text-emerald-800">{money(c.spentNgn)}</td>
                    <td className="px-4 py-3 text-stone-500">{dateTime(c.lastOrderAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setReplyTarget({ to: c.email, subject: 'A Note from Ramat Essence Luxe', message: `Dear ${c.name || 'Valued Customer'},\n\n` })}
                        className="inline-flex items-center gap-1 border border-sand bg-cream px-3 py-1.5 text-xs font-semibold hover:border-gold"
                      >
                        <Mail size={12} /> Email
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : subTab === 'messages' ? (
        filteredMessages.length === 0 ? (
          <div className="border border-sand bg-white p-12 text-center text-sm text-stone-500">No contact messages received yet.</div>
        ) : (
          <div className="space-y-3">
            {filteredMessages.map((m) => (
              <div key={m.id} className={`border bg-white p-5 ${m.status === 'new' ? 'border-gold' : 'border-sand'}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-ink">{m.name}</p>
                    <p className="text-xs text-stone-500">{m.email}{m.phone ? ` · ${m.phone}` : ''} · {dateTime(m.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={m.status === 'new' ? 'amber' : m.status === 'closed' ? 'neutral' : 'green'}>{m.status}</StatusBadge>
                    <select value={m.status} onChange={(e) => updateMsgStatus(m.id, e.target.value)} aria-label="Message status" className="border border-sand bg-white px-2 py-1.5 text-xs">
                      {['new', 'read', 'replied', 'closed'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <button type="button" onClick={() => setDetailMsg(m)} className="border border-sand bg-cream px-3 py-1.5 text-xs font-semibold">View</button>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-stone-700">{m.message}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (m.status === 'new') updateMsgStatus(m.id, 'replied');
                      setReplyTarget({
                        to: m.email,
                        subject: 'Re: Your Message to Ramat Essence Luxe',
                        message: `Hello ${m.name},\n\nThank you for reaching out to us.\n\n[Write your reply here]\n\nBest regards,\nRamat Essence Luxe\n\n---\nYour message:\n${m.message}`,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 bg-obsidian px-4 py-2 text-xs font-bold text-amber"
                  >
                    <Send size={12} /> Reply by Email
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        filteredWholesale.length === 0 ? (
          <div className="border border-sand bg-white p-12 text-center text-sm text-stone-500">No wholesale inquiries yet.</div>
        ) : (
          <div className="space-y-3">
            {filteredWholesale.map((w) => (
              <div key={w.id} className={`border bg-white p-5 ${w.status === 'new' ? 'border-gold' : 'border-sand'}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-ink">{w.customerName}</p>
                    <p className="text-xs text-stone-500">{w.customerEmail} · {dateTime(w.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {w.estimatedUnits && <span className="bg-gold/15 px-2.5 py-1 text-xs font-bold text-gold">{w.estimatedUnits} units</span>}
                    <select value={w.status} onChange={(e) => updateWholesaleStatus(w.id, e.target.value)} aria-label="Wholesale status" className="border border-sand bg-white px-2 py-1.5 text-xs font-semibold">
                      {['new', 'contacted', 'closed'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <button
                      type="button"
                      onClick={() => setReplyTarget({
                        to: w.customerEmail,
                        subject: 'Your Wholesale Enquiry — Ramat Essence Luxe',
                        message: `Hello ${w.customerName},\n\nThank you for your interest in stocking Ramat Essence Luxe! Please find details regarding your enquiry below:\n\n[Add your wholesale price sheet / details here]\n\nWarm regards,\nRamat Essence Luxe`,
                      })}
                      className="inline-flex items-center gap-1.5 bg-obsidian px-3.5 py-2 text-xs font-bold text-amber"
                    >
                      <Mail size={12} /> Reply
                    </button>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-line rounded bg-cream p-3 text-xs leading-relaxed text-stone-700">{w.message}</p>
              </div>
            ))}
          </div>
        )
      )}

      <Modal open={Boolean(detailMsg)} onClose={() => setDetailMsg(null)} title="Message Detail" maxWidth="max-w-xl">
        {detailMsg && (
          <div className="space-y-3 text-xs leading-relaxed text-stone-700">
            <p><strong>From:</strong> {detailMsg.name} ({detailMsg.email})</p>
            {detailMsg.phone && <p><strong>Phone:</strong> {detailMsg.phone}</p>}
            <p><strong>Received:</strong> {dateTime(detailMsg.createdAt)}</p>
            <div className="whitespace-pre-line border border-sand bg-cream p-4 text-sm">{detailMsg.message}</div>
          </div>
        )}
      </Modal>

      <EmailComposerModal
        open={Boolean(replyTarget)}
        defaultTo={replyTarget?.to}
        defaultSubject={replyTarget?.subject}
        defaultMessage={replyTarget?.message}
        onClose={() => { const msg = detailMsg; setReplyTarget(null); if (msg) loadAll(); }}
      />
    </div>
  );
};
