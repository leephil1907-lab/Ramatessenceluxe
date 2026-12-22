import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, Loader2, Plus, RefreshCw, Send, Sparkles, Trash2, Users } from 'lucide-react';
import type { EmailLog, Subscriber } from '../../lib/types';
import { adminFetch, dateTime } from '../adminApi';
import { inputCls, labelCls, Modal, StatusBadge } from '../components/Modal';

interface TemplateMeta {
  key: string;
  label: string;
  category: string;
  mode: 'auto' | 'manual';
  triggerNote: string;
  subject: string;
  heading: string;
  message: string;
}

interface TemplateCatalogResponse {
  templates: TemplateMeta[];
  previews: Record<string, { subject: string; html: string; text: string }>;
  emailConfigured: boolean;
}

export const NewsletterTab: React.FC = () => {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [counts, setCounts] = useState({ subscribed: 0, unsubscribed: 0 });
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [emailFrom, setEmailFrom] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  // Compose
  const [mode, setMode] = useState<'single' | 'campaign'>('campaign');
  const [audience, setAudience] = useState<'subscribers' | 'customers'>('subscribers');
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [selectedKey, setSelectedKey] = useState('');
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ ok: boolean; text: string; detail?: string } | null>(null);

  // Templates & live preview
  const [templates, setTemplates] = useState<TemplateMeta[]>([]);
  const [templatePreviews, setTemplatePreviews] = useState<Record<string, { subject: string; html: string; text: string }>>({});
  const [previewMode, setPreviewMode] = useState<'draft' | 'template'>('draft');
  const [previewKey, setPreviewKey] = useState('order_placed');
  const [draftHtml, setDraftHtml] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewReqId = useRef(0);

  // Subscribers CRUD
  const [newEmail, setNewEmail] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [subSearch, setSubSearch] = useState('');

  const load = async () => {
    setLoading(true);
    setErr('');
    try {
      const [nl, lg] = await Promise.all([
        adminFetch<{ subscribers: Subscriber[]; counts: { subscribed: number; unsubscribed: number } }>('/api/admin/newsletter'),
        adminFetch<{ emailConfigured: boolean; emailFrom: string; logs: EmailLog[] }>('/api/admin/email-logs'),
      ]);
      setSubscribers(nl.subscribers || []);
      setCounts(nl.counts || { subscribed: 0, unsubscribed: 0 });
      setLogs(lg.logs || []);
      setEmailConfigured(Boolean(lg.emailConfigured));
      setEmailFrom(lg.emailFrom || '');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load newsletter data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    let cancelled = false;
    adminFetch<TemplateCatalogResponse>('/api/admin/email/templates')
      .then((res) => {
        if (cancelled) return;
        setTemplates(res.templates || []);
        setTemplatePreviews(res.previews || {});
        const firstManual = (res.templates || []).find((t) => t.mode === 'manual');
        if (firstManual) setPreviewKey(firstManual.key);
      })
      .catch(() => { /* newsletter itself still works */ });
    return () => { cancelled = true; };
  }, []);

  const selectedTpl = useMemo(() => templates.find((t) => t.key === selectedKey), [templates, selectedKey]);

  const categories = useMemo(() => {
    const out: string[] = [];
    templates.forEach((t) => { if (!out.includes(t.category)) out.push(t.category); });
    return out;
  }, [templates]);

  const autoTemplates = useMemo(() => templates.filter((t) => t.mode === 'auto'), [templates]);

  const applyTemplate = (key: string) => {
    setSelectedKey(key);
    if (!key) return;
    const t = templates.find((x) => x.key === key);
    if (t) {
      setSubject(t.subject);
      setMessage(t.message);
      setPreviewMode('draft');
    }
  };

  // Live debounced draft preview through the real server email builder
  useEffect(() => {
    if (previewMode !== 'draft') return;
    const timer = setTimeout(async () => {
      const id = ++previewReqId.current;
      setPreviewLoading(true);
      try {
        const res = await adminFetch<{ subject: string; html: string }>('/api/admin/email/send', {
          method: 'POST',
          body: {
            preview: true,
            subject: subject || 'Your Email Subject Preview',
            heading: selectedTpl?.heading || subject || undefined,
            message: message || 'Write your message on the left to see the luxury branded preview here.\n\nEvery email includes your logo, signature gold and ivory identity, CAC trust and social links.',
            templateKey: selectedKey || undefined,
          },
        });
        if (id === previewReqId.current) {
          setDraftHtml(res.html);
          setDraftSubject(res.subject);
        }
      } catch {
        if (id === previewReqId.current) setDraftHtml('');
      } finally {
        if (id === previewReqId.current) setPreviewLoading(false);
      }
    }, 550);
    return () => clearTimeout(timer);
  }, [subject, message, selectedKey, previewMode, selectedTpl]);

  const previewInfo = previewMode === 'template' ? templatePreviews[previewKey] : null;
  const activePreviewHtml = previewMode === 'template' ? (previewInfo?.html || '') : draftHtml;
  const activePreviewSubject = previewMode === 'template' ? (previewInfo?.subject || '') : draftSubject;
  const activePreviewNote = previewMode === 'template'
    ? templates.find((t) => t.key === previewKey)?.triggerNote
    : selectedTpl?.mode === 'auto' ? selectedTpl.triggerNote : '';

  const sendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setSendResult(null);
    try {
      const payload = mode === 'campaign'
        ? { mode: 'campaign', audience, subject, message, templateKey: selectedKey || undefined }
        : { to: to.trim(), subject, message, templateKey: selectedKey || undefined };
      const res = await adminFetch<{ ok: boolean; message: string; error?: string; sent?: number; failed?: number; skipped?: number; total?: number }>(
        '/api/admin/email/send',
        { method: 'POST', body: payload }
      );
      setSendResult({
        ok: Boolean(res.ok),
        text: res.message || (res.ok ? 'Email sent.' : 'Email was not sent.'),
        detail: res.skipped || res.failed ? `Skipped: ${res.skipped || 0} · Failed: ${res.failed || 0}` : undefined,
      });
      await load();
    } catch (e) {
      setSendResult({ ok: false, text: e instanceof Error ? e.message : 'Could not send email.' });
    } finally {
      setSending(false);
    }
  };

  const addSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/api/admin/newsletter', { method: 'POST', body: { email: newEmail } });
      setNewEmail('');
      setAddOpen(false);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not add subscriber.');
    }
  };

  const toggleSubStatus = async (s: Subscriber) => {
    try {
      await adminFetch(`/api/admin/newsletter/${s.id}`, { method: 'PATCH', body: { status: s.status === 'subscribed' ? 'unsubscribed' : 'subscribed' } });
      setSubscribers((prev) => prev.map((x) => (x.id === s.id ? { ...x, status: x.status === 'subscribed' ? 'unsubscribed' : 'subscribed' } : x)));
      setCounts((prev) => ({
        ...prev,
        subscribed: Math.max(0, prev.subscribed + (s.status === 'subscribed' ? -1 : 1)),
        unsubscribed: Math.max(0, prev.unsubscribed + (s.status === 'subscribed' ? 1 : -1)),
      }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update subscriber.');
    }
  };

  const deleteSub = async (id: string) => {
    try {
      await adminFetch(`/api/admin/newsletter/${id}`, { method: 'DELETE' });
      setSubscribers((prev) => prev.filter((x) => x.id !== id));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not delete subscriber.');
    }
  };

  const filteredSubs = useMemo(() => {
    const term = subSearch.trim().toLowerCase();
    return term ? subscribers.filter((s) => s.email.includes(term)) : subscribers;
  }, [subscribers, subSearch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-3xl font-bold text-ink">Newsletter &amp; Email Center</h2>
          <p className="text-xs text-stone-500">Luxury white, gold &amp; cream emails with your brand seal, WhatsApp link, CAC trust and Instagram, TikTok &amp; Facebook links — with 100% honest Resend logging.</p>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-2 border border-[#ddd2be] bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:border-gold">
          <RefreshCw size={14} /> Refresh Logs
        </button>
      </div>

      {!loading && !emailConfigured && (
        <div className="flex items-start gap-3 border border-amber-300 bg-amber-50 px-5 py-4 text-xs leading-relaxed text-amber-950">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-700" />
          <div>
            <p className="font-bold text-sm">Email Sending Is Not Configured Yet (Resend API key missing)</p>
            <p className="mt-1">To send real emails, add <strong className="font-mono">RESEND_API_KEY</strong> (and optionally <strong className="font-mono">EMAIL_FROM</strong> with a verified domain) in your Render Web Service → Environment settings, then redeploy. Until then, every email — automated or campaign — is honestly recorded as <strong>skipped</strong> in the log below, never reported as sent. You can still design and preview every template here.</p>
          </div>
        </div>
      )}
      {!loading && emailConfigured && (
        <div className="flex items-center gap-3 border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-xs font-semibold text-emerald-900">
          <CheckCircle2 size={18} className="text-emerald-700" /> Resend email delivery is active — sending from <span className="font-mono">{emailFrom}</span>.
        </div>
      )}

      {err && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{err}</div>}

      <div className="grid items-start gap-6 xl:grid-cols-5">
        {/* Composer */}
        <form onSubmit={sendEmail} className="border border-sand bg-white p-5 sm:p-7 xl:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-editorial text-2xl font-bold text-ink">Compose Branded Email</h3>
            <div className="flex border border-sand bg-cream p-1">
              <button type="button" onClick={() => setMode('campaign')} className={`px-3 py-1.5 text-xs font-bold ${mode === 'campaign' ? 'bg-[#d3b677] text-ink' : 'text-stone-600'}`}>Campaign</button>
              <button type="button" onClick={() => setMode('single')} className={`px-3 py-1.5 text-xs font-bold ${mode === 'single' ? 'bg-[#d3b677] text-ink' : 'text-stone-600'}`}>One Person</button>
            </div>
          </div>

          {/* Grouped full template catalog */}
          <label className={`${labelCls} mt-5`}>
            <span className="inline-flex items-center gap-1.5"><Sparkles size={13} className="text-gold" /> Choose a Branded Template (subject &amp; text stay fully editable)</span>
            <select
              aria-label="Choose branded email template"
              value={selectedKey}
              onChange={(e) => applyTemplate(e.target.value)}
              className={inputCls}
            >
              <option value="">Custom blank message (start fresh)</option>
              {categories.map((cat) => (
                <optgroup key={cat} label={cat}>
                  {templates.filter((t) => t.category === cat).map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.mode === 'manual' ? '✉ ' : '⚡ '}{t.label} {t.mode === 'auto' ? '· Auto-event design' : ''}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          {selectedTpl && (
            <div className={`mt-3 rounded-sm border px-4 py-3 text-[11px] leading-relaxed ${selectedTpl.mode === 'auto' ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-sand bg-cream text-stone-700'}`}>
              <p className="font-bold">{selectedTpl.mode === 'auto' ? 'Automatic template' : 'Ready-to-edit template'} · {selectedTpl.category}</p>
              <p className="mt-0.5">{selectedTpl.triggerNote}</p>
              {selectedTpl.mode === 'auto' && (
                <p className="mt-1.5 font-semibold">Note: Sending from here sends your edited copy above. To see the exact automated layout with order items and buttons, click “View Layout” below.</p>
              )}
              {selectedTpl.mode === 'auto' && (
                <button
                  type="button"
                  onClick={() => { setPreviewKey(selectedTpl.key); setPreviewMode('template'); }}
                  className="mt-2 inline-flex items-center gap-1.5 font-bold text-gold underline underline-offset-4 hover:text-ink"
                >
                  <Eye size={13} /> View exact automated design
                </button>
              )}
            </div>
          )}

          <div className="mt-4 space-y-4">
            {mode === 'campaign' ? (
              <label className={labelCls}>
                Audience Group
                <select value={audience} onChange={(e) => setAudience(e.target.value as 'subscribers' | 'customers')} className={inputCls}>
                  <option value="subscribers">Newsletter Subscribers ({counts.subscribed} active)</option>
                  <option value="customers">All Past Customers from Orders</option>
                </select>
              </label>
            ) : (
              <label className={labelCls}>
                Recipient Email Address *
                <input type="email" required value={to} onChange={(e) => setTo(e.target.value)} placeholder="customer@example.com" className={inputCls} />
              </label>
            )}

            <label className={labelCls}>
              Subject Line *
              <input required value={subject} onChange={(e) => { setSubject(e.target.value); setPreviewMode('draft'); }} placeholder="Email subject…" className={inputCls} />
            </label>

            <label className={labelCls}>
              Message * (line breaks &amp; paragraphs preserved)
              <textarea
                required
                rows={8}
                value={message}
                onChange={(e) => { setMessage(e.target.value); setPreviewMode('draft'); }}
                placeholder={'Hello,\n\nWrite your announcement here…\n\nBest regards,\nRamat Essence Luxe'}
                className={inputCls}
              />
            </label>
          </div>

          {sendResult && (
            <div className={`mt-4 border px-4 py-3 text-xs leading-relaxed ${sendResult.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-950'}`}>
              <p className="font-bold">{sendResult.text}</p>
              {sendResult.detail && <p className="mt-1">{sendResult.detail}</p>}
            </div>
          )}

          <button type="submit" disabled={sending} className="btn-gold mt-5 inline-flex items-center gap-2 px-6 py-3.5 text-xs font-bold uppercase tracking-wider">
            {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            {sending ? 'Sending…' : mode === 'campaign' ? `Send Campaign to ${audience === 'subscribers' ? `${counts.subscribed} Subscribers` : 'Past Customers'}` : 'Send Email'}
          </button>
        </form>

        {/* Subscribers summary & table */}
        <div className="border border-sand bg-white xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand px-5 py-4">
            <div>
              <h3 className="flex items-center gap-2 font-editorial text-2xl font-bold text-ink"><Users size={18} className="text-gold" /> Subscribers</h3>
              <p className="text-[11px] text-stone-500">{counts.subscribed} subscribed · {counts.unsubscribed} unsubscribed</p>
            </div>
            <button type="button" onClick={() => setAddOpen(true)} className="inline-flex items-center gap-1 bg-[#d3b677] px-3 py-2 text-xs font-bold text-ink">
              <Plus size={13} /> Add
            </button>
          </div>
          <div className="border-b border-sand p-3">
            <input value={subSearch} onChange={(e) => setSubSearch(e.target.value)} placeholder="Filter emails…" className="w-full border border-sand bg-cream px-3 py-2 text-xs outline-none focus:border-gold" />
          </div>
          <div className="max-h-[560px] divide-y divide-sand overflow-y-auto">
            {filteredSubs.length === 0 ? (
              <p className="p-6 text-center text-xs text-stone-500">No subscribers yet.</p>
            ) : filteredSubs.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{s.email}</p>
                  <p className="text-[10px] text-stone-500">{s.source} · {s.status}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => toggleSubStatus(s)} className={`px-2 py-1 text-[10px] font-bold ${s.status === 'subscribed' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>
                    {s.status === 'subscribed' ? 'Unsub' : 'Sub'}
                  </button>
                  <button type="button" onClick={() => deleteSub(s.id)} aria-label={`Delete subscriber ${s.email}`} className="p-1 text-red-500 hover:bg-red-50">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Brand Identity Preview + Automatic Event Library */}
      <div className="border border-sand bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-editorial text-2xl font-bold text-ink sm:text-3xl">Luxury Email Design &amp; Automatic Events</h3>
            <p className="mt-1 text-xs text-stone-500">Preview any automated order/fulfillment email or see your own draft wrapped in your bright white, gold &amp; cream brand shell.</p>
          </div>
          <div className="flex border border-sand bg-cream p-1">
            <button
              type="button"
              onClick={() => setPreviewMode('draft')}
              className={`px-3 py-1.5 text-xs font-bold ${previewMode === 'draft' ? 'bg-[#d3b677] text-ink' : 'text-stone-600'}`}
            >
              My Draft Preview
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('template')}
              className={`px-3 py-1.5 text-xs font-bold ${previewMode === 'template' ? 'bg-[#d3b677] text-ink' : 'text-stone-600'}`}
            >
              Full Template Design
            </button>
          </div>
        </div>

        {/* Automatic triggers quick-preview chips */}
        {autoTemplates.length > 0 && (
          <div className="mt-5 border border-sand bg-cream/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-600">Automatic Email Events (click to preview design):</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {autoTemplates.map((t) => {
                const active = previewMode === 'template' && previewKey === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => { setPreviewKey(t.key); setPreviewMode('template'); }}
                    className={`rounded-sm px-3 py-1.5 text-[11px] font-semibold transition ${active ? 'bg-[#d3b677] text-ink ring-1 ring-gold' : 'border border-sand bg-white text-stone-700 hover:border-gold'}`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ecd48c] bg-[#fff9e8] px-4 py-3 text-xs text-ink">
          <p className="truncate"><span className="font-bold text-gold">Subject:</span> {activePreviewSubject || (previewLoading ? 'Rendering preview…' : 'Preview')}</p>
          <span className="text-[10px] uppercase tracking-wider text-stone-500">Sample preview · uses real store details</span>
        </div>
        {activePreviewNote && (
          <p className="mt-2 text-xs italic text-stone-600">{activePreviewNote}</p>
        )}
        <iframe
          title="Email preview"
          srcDoc={activePreviewHtml || '<!doctype html><html><body style="font-family:sans-serif;background:#f3eee4;color:#6b6258;padding:40px;text-align:center;">Rendering preview…</body></html>'}
          sandbox="allow-same-origin allow-modals"
          className="mt-2 h-[620px] w-full border border-sand bg-[#f3eee4]"
        />
      </div>

      {/* Email logs */}
      <div className="border border-sand bg-white">
        <div className="flex items-center justify-between border-b border-sand px-5 py-4">
          <h3 className="font-editorial text-2xl font-bold text-ink">Email Delivery Logs</h3>
          <span className="text-xs text-stone-500">Most recent {logs.length}</span>
        </div>
        {logs.length === 0 ? (
          <p className="p-8 text-center text-xs text-stone-500">No emails have been attempted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-cream text-[11px] uppercase text-stone-500">
                <tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Recipient</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Result</th><th className="px-4 py-3">Details</th></tr>
              </thead>
              <tbody className="divide-y divide-sand">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-stone-500">{dateTime(l.createdAt)}</td>
                    <td className="px-4 py-2.5 font-semibold text-ink">{l.recipient}</td>
                    <td className="px-4 py-2.5 max-w-[220px] truncate">{l.subject}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge tone={l.status === 'sent' ? 'green' : l.status === 'failed' ? 'red' : 'amber'}>{l.status}</StatusBadge>
                    </td>
                    <td className="px-4 py-2.5 max-w-xs text-[11px] text-stone-500">
                      {l.errorMessage || (l.status === 'sent' ? 'Accepted by Resend' : '—')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Newsletter Subscriber" maxWidth="max-w-md">
        <form onSubmit={addSubscriber} className="space-y-4">
          <label className={labelCls}>Email Address<input required type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className={inputCls} /></label>
          <button type="submit" className="btn-gold w-full py-3 text-xs font-bold uppercase">Add Subscriber</button>
        </form>
      </Modal>
    </div>
  );
};
