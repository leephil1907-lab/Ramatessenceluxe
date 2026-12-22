import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BadgeCheck, Check, Copy, ExternalLink, X } from 'lucide-react';
import { useStore } from '../lib/store';

export const CAC_PUBLIC_SEARCH_URL = 'https://icrp.cac.gov.ng/public-search/';

// Clean emblem for the Corporate Affairs Commission (CAC) badge.
// Emerald + gold seal ring with laurel accents, star and clear CAC monogram.
export const CacSealIcon: React.FC<{ size?: number; className?: string }> = ({ size = 36, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    role="img"
    aria-label="CAC seal"
    className={`shrink-0 ${className}`}
  >
    <circle cx="50" cy="50" r="48" fill="#c99b2e" />
    <circle cx="50" cy="50" r="44" fill="#11803e" />
    <circle cx="50" cy="50" r="35" fill="#fffdf6" stroke="#e0b747" strokeWidth="2" />
    {/* Laurel arcs */}
    <path d="M25 62 C18 50 20 37 30 29" fill="none" stroke="#c99b2e" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M75 62 C82 50 80 37 70 29" fill="none" stroke="#c99b2e" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="23" cy="54" r="2" fill="#c99b2e" />
    <circle cx="23" cy="44" r="2" fill="#c99b2e" />
    <circle cx="27" cy="35" r="2" fill="#c99b2e" />
    <circle cx="77" cy="54" r="2" fill="#c99b2e" />
    <circle cx="77" cy="44" r="2" fill="#c99b2e" />
    <circle cx="73" cy="35" r="2" fill="#c99b2e" />
    {/* Top star */}
    <path d="M50 18.5 L52.1 23 L57 23.5 L53.3 26.8 L54.4 31.5 L50 29 L45.6 31.5 L46.7 26.8 L43 23.5 L47.9 23 Z" fill="#e0b747" />
    <text
      x="50"
      y="57"
      textAnchor="middle"
      fontFamily="Georgia, 'Times New Roman', serif"
      fontWeight="700"
      fontSize="20"
      fill="#0f6b36"
      letterSpacing="0.5"
    >
      CAC
    </text>
    <text
      x="50"
      y="68"
      textAnchor="middle"
      fontFamily="'Plus Jakarta Sans', Arial, sans-serif"
      fontWeight="700"
      fontSize="6.4"
      fill="#9c731b"
      letterSpacing="1.1"
    >
      NIGERIA
    </text>
  </svg>
);

interface CacBadgeProps {
  className?: string;
  tone?: 'cream' | 'white' | 'dark';
  compact?: boolean;
}

export const CacBadge: React.FC<CacBadgeProps> = ({ className = '', tone = 'cream', compact = false }) => {
  const { config } = useStore();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const regNumber = (config.brand.cacRegNumber || '8147467').trim() || '8147467';
  const registeredName = (config.brand.cacBusinessName || 'RAMAT_ESSENCE-LUXE').trim() || 'RAMAT_ESSENCE-LUXE';
  const tradingName = config.brand.name || 'Ramat Essence Luxe';
  const cacLabel = config.brand.cacLabel || 'CAC Registered Business';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(regNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch (_) {
      // Clipboard not available in insecure context — harmless fallback below.
      setCopied(false);
    }
  };

  const tones = {
    cream: 'border-[#ead7ab] bg-[#fffaf0] text-ink hover:border-gold',
    white: 'border-[#ead7ab] bg-white text-ink shadow-sm hover:border-gold hover:shadow-md',
    dark: 'border-gold/40 bg-[#1e2c22]/40 text-white hover:border-amber',
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-2.5 rounded-full border px-3 py-1.5 text-left transition duration-200 ${tones[tone]} ${className}`}
        aria-label={`View CAC registration details — Registration number ${regNumber}`}
        title="Click to see our CAC certificate details"
      >
        <CacSealIcon size={compact ? 22 : 30} />
        {compact ? (
          <span className="whitespace-nowrap text-[11px] font-bold text-ink">
            CAC Verified · BN {regNumber}
          </span>
        ) : (
          <span className="leading-tight">
            <span className={`block text-[11px] font-bold ${tone === 'dark' ? 'text-amber' : 'text-ink'}`}>{cacLabel}</span>
            <span className={`block text-[10px] font-semibold tracking-wide ${tone === 'dark' ? 'text-gold-soft' : 'text-stone-600'}`}>
              Reg. No. {regNumber} · Verify
            </span>
          </span>
        )}
      </button>

      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {open && (
            <div
              className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto p-4"
              role="dialog"
              aria-modal="true"
              aria-label="CAC business registration verification"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 bg-[#1f170a]/60 backdrop-blur-[3px]"
                onClick={() => setOpen(false)}
              />
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 14, scale: 0.98 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 my-auto w-full max-w-md overflow-hidden rounded-2xl border border-[#e8d5a3] bg-white text-ink shadow-2xl"
              >
                <div className="h-1.5 w-full bg-gradient-to-r from-[#11803e] via-[#f7bf17] to-[#c99b2e]" />
                <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
                  <div className="flex items-center gap-3">
                    <CacSealIcon size={54} />
                    <div>
                      <h3 className="font-editorial text-2xl font-bold leading-tight text-ink">Business Registration</h3>
                      <p className="text-xs font-medium text-stone-500">Corporate Affairs Commission · Nigeria</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close CAC verification"
                    className="rounded-full p-1.5 text-stone-500 transition hover:bg-cream hover:text-ink"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="px-5 pb-6 pt-4 sm:px-6">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                    <BadgeCheck size={14} className="text-emerald-600" /> Officially Registered Business Name
                  </div>

                  <dl className="mt-4 divide-y divide-[#f1e8d4] rounded-xl border border-[#efe2c3] bg-[#fffdf7]">
                    <div className="px-4 py-3">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-gold">Registered Name (CAC Certificate)</dt>
                      <dd className="mt-0.5 text-sm font-extrabold tracking-wide text-ink">{registeredName}</dd>
                    </div>
                    <div className="px-4 py-3">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-gold">Trading Name on This Website</dt>
                      <dd className="mt-0.5 text-sm font-bold text-ink">{tradingName}</dd>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-gold">Business Name Registration No.</dt>
                        <dd className="mt-0.5 font-mono text-base font-bold text-ink">BN {regNumber}</dd>
                      </div>
                      <button
                        type="button"
                        onClick={copyNumber}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#e5cf8c] bg-white px-3 py-1.5 text-[11px] font-bold text-ink transition hover:border-gold"
                      >
                        {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                        {copied ? 'Copied' : 'Copy No.'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 px-4 py-3">
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-gold">Registered On</dt>
                        <dd className="mt-0.5 text-xs font-bold text-ink">19 Dec 2024</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-gold">Law / Act</dt>
                        <dd className="mt-0.5 text-xs font-bold text-ink">CAMA 2020</dd>
                      </div>
                    </div>
                    <div className="px-4 py-3">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-gold">Approved Nature of Business</dt>
                      <dd className="mt-1 text-xs leading-relaxed text-stone-700">
                        Fragrances, fashionable wears, fashion training and general merchandise.
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-3.5 text-xs leading-relaxed text-stone-600">
                    This website is operated by <strong className="text-ink">{tradingName}</strong> — the trading brand of <strong className="text-ink">{registeredName}</strong> (Business Name Registration No. {regNumber}). You can verify our registration directly on the CAC Public Search portal.
                  </p>

                  <a
                    href={CAC_PUBLIC_SEARCH_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-emerald-800"
                  >
                    Verify on Official CAC Public Search <ExternalLink size={14} />
                  </a>
                  <p className="mt-2 text-center text-[10px] leading-relaxed text-stone-500">
                    Opens CAC’s official public-search portal in a new tab — search “RAMAT ESSENCE LUXE” or enter {regNumber}.
                  </p>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
};
