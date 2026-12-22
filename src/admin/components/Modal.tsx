import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-2xl', children, footer }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[150] flex items-start justify-center overflow-y-auto p-3 sm:p-6 md:p-8" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-[#14100d]/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`relative my-auto w-full ${maxWidth} border border-sand bg-[#fffdfa] text-ink shadow-2xl`}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#ecd48c] bg-gradient-to-r from-[#fff4cf] via-[#fffbf0] to-white px-5 py-4 text-ink sm:px-7">
          <div>
            <h2 className="font-editorial text-2xl font-bold leading-tight sm:text-3xl">{title}</h2>
            {subtitle && <p className="mt-1 text-xs text-stone-600">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="p-1.5 text-stone-600 hover:bg-[#fff1c2] hover:text-ink">
            <X size={22} />
          </button>
        </div>
        <div className="max-h-[calc(100vh-190px)] overflow-y-auto p-5 sm:p-7">{children}</div>
        {footer && <div className="sticky bottom-0 border-t border-sand bg-cream px-5 py-4 sm:px-7">{footer}</div>}
      </div>
    </div>
  );
};

export const inputCls = 'mt-1.5 w-full border border-[#dfd5c3] bg-white px-3 py-2.5 text-sm text-ink outline-none transition focus:border-gold disabled:bg-stone-100 disabled:text-stone-400';
export const labelCls = 'block text-xs font-semibold text-stone-700';

export function StatusBadge({ tone = 'neutral', children }: { tone?: 'green' | 'amber' | 'red' | 'blue' | 'neutral' | 'dark'; children: React.ReactNode }) {
  const tones: Record<string, string> = {
    green: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
    amber: 'bg-amber-100 text-amber-900 ring-amber-200',
    red: 'bg-red-100 text-red-800 ring-red-200',
    blue: 'bg-sky-100 text-sky-900 ring-sky-200',
    dark: 'bg-[#f7bf17] text-ink ring-[#e5b321]',
    neutral: 'bg-stone-200 text-stone-700 ring-stone-300',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ring-1 ${tones[tone] || tones.neutral}`}>
      {children}
    </span>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onChange}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${checked ? 'bg-emerald-600' : 'bg-stone-300'}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}
