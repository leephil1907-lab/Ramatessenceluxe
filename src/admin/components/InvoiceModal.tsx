import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Loader2, Mail, Printer } from 'lucide-react';
import { adminFetch, getAdminToken } from '../adminApi';
import { Modal } from './Modal';

export const InvoiceModal: React.FC<{ invoiceId: string | null; onClose: () => void }> = ({ invoiceId, onClose }) => {
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [emailState, setEmailState] = useState<{ loading: boolean; ok: boolean; text: string } | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setEmailState(null);
    setHtml('');
    setErr('');
    if (!invoiceId) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/admin/invoices/${invoiceId}/print`, { headers: { Authorization: `Bearer ${getAdminToken()}` } })
      .then(async (r) => {
        const text = await r.text();
        if (cancelled) return;
        if (!r.ok) throw new Error('Could not load invoice HTML.');
        setHtml(text);
      })
      .catch((e) => { if (!cancelled) setErr(e instanceof Error ? e.message : 'Could not load invoice.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [invoiceId]);

  const doPrint = () => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.focus();
      win.print();
    }
  };

  const openInNewTab = () => {
    if (!html) return;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const sendEmail = async () => {
    if (!invoiceId) return;
    setEmailState({ loading: true, ok: false, text: '' });
    try {
      const res = await adminFetch<{ ok: boolean; message: string; error?: string }>(`/api/admin/invoices/${invoiceId}/email`, {
        method: 'POST',
        body: {},
      });
      setEmailState({ loading: false, ok: Boolean(res.ok), text: res.message || (res.ok ? 'Invoice emailed.' : 'Invoice was not sent.') });
    } catch (e) {
      setEmailState({ loading: false, ok: false, text: e instanceof Error ? e.message : 'Failed to send invoice.' });
    }
  };

  return (
    <Modal
      open={Boolean(invoiceId)}
      onClose={onClose}
      title="Invoice Preview"
      subtitle="Generated from saved PostgreSQL invoice data — print or save as PDF."
      maxWidth="max-w-5xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" disabled={!html || emailState?.loading} onClick={sendEmail} className="inline-flex items-center gap-2 border border-[#dfd5c3] bg-white px-4 py-2.5 text-xs font-bold text-ink hover:border-gold">
            <Mail size={14} /> {emailState?.loading ? 'Sending Email…' : 'Email Invoice to Customer'}
          </button>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!html} onClick={openInNewTab} title="Opens clean invoice page (press Ctrl+P / Cmd+P to print there)" className="inline-flex items-center gap-2 border border-[#dfd5c3] bg-white px-4 py-2.5 text-xs font-bold text-ink hover:border-gold">
              <ExternalLink size={14} /> Open Tab
            </button>
            <button type="button" onClick={onClose} className="border border-[#dfd5c3] bg-white px-4 py-2.5 text-xs font-bold text-ink hover:border-gold">
              Close
            </button>
            <button type="button" disabled={!html} onClick={doPrint} className="inline-flex items-center gap-2 bg-obsidian px-5 py-2.5 text-xs font-bold text-amber hover:bg-[#2a231d]">
              <Printer size={14} /> Print / Save PDF
            </button>
          </div>
        </div>
      }
    >
      {loading && <div className="flex items-center justify-center py-20 text-xs text-stone-500"><Loader2 className="mr-2 animate-spin text-gold" size={18} /> Preparing invoice…</div>}
      {err && <div className="border border-red-200 bg-red-50 p-4 text-xs text-red-800">{err}</div>}
      {emailState && !emailState.loading && (
        <div className={`mb-4 border px-4 py-3 text-xs ${emailState.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
          {emailState.text}
        </div>
      )}
      {html && <iframe ref={iframeRef} title="Invoice" srcDoc={html} sandbox="allow-same-origin allow-modals" className="h-[68vh] w-full border border-sand bg-white" />}
    </Modal>
  );
};
