import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { adminFetch } from '../adminApi';
import { Modal, inputCls, labelCls } from './Modal';

export const EmailComposerModal: React.FC<{
  open: boolean;
  defaultTo?: string;
  defaultSubject?: string;
  defaultMessage?: string;
  onClose: () => void;
  onSent?: () => void;
}> = ({ open, defaultTo = '', defaultSubject = '', defaultMessage = '', onClose, onSent }) => {
  const [to, setTo] = useState(defaultTo);
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState(defaultMessage);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (open) {
      setTo(defaultTo);
      setSubject(defaultSubject);
      setMessage(defaultMessage);
      setResult(null);
    }
  }, [open, defaultTo, defaultSubject, defaultMessage]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await adminFetch<{ ok: boolean; message: string; error?: string }>('/api/admin/email/send', {
        method: 'POST',
        body: { to, subject, message },
      });
      setResult({ ok: Boolean(res.ok), text: res.message || (res.ok ? 'Email sent.' : 'Email was not sent.') });
      onSent?.();
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : 'Could not send email.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title="Send Email to Customer"
      subtitle="Sent via Resend when RESEND_API_KEY is configured. Every attempt is logged truthfully below."
      maxWidth="max-w-2xl"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className="border border-sand bg-white px-4 py-2.5 text-xs font-semibold">Close</button>
          <button type="submit" form="reply-email-form" disabled={busy} className="btn-gold inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} {busy ? 'Sending…' : 'Send Email'}
          </button>
        </div>
      }
    >
      <form id="reply-email-form" onSubmit={send} className="space-y-4">
        <label className={labelCls}>Recipient Email *<input required type="email" value={to} onChange={(e) => setTo(e.target.value)} className={inputCls} /></label>
        <label className={labelCls}>Subject *<input required value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls} /></label>
        <label className={labelCls}>
          Message * (line breaks are preserved in the delivered email)
          <textarea required rows={10} value={message} onChange={(e) => setMessage(e.target.value)} className={inputCls} placeholder={'Hello,\n\nWrite your message here…\n\nWarm regards,\nRamat Essence Luxe'} />
        </label>
        {result && (
          <div className={`flex items-start gap-2.5 border px-4 py-3 text-xs leading-relaxed ${result.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-950'}`}>
            {result.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-700" /> : <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-700" />}
            <span>{result.text}</span>
          </div>
        )}
      </form>
    </Modal>
  );
};
