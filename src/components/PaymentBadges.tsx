import React from 'react';

/**
 * Crisp inline-SVG payment method badges on clean white pills.
 * Self-contained vector marks — no external images, crisp at every screen density.
 */
export const PaymentBadges: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex flex-wrap items-center gap-2 ${className}`} aria-label="Payment methods">
    {/* Bank Transfer */}
    <div className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e5dcc9] bg-white px-3 shadow-[0_2px_6px_-4px_rgba(32,26,18,0.14)]" title="Direct Bank Transfer">
      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#241d14] text-[11px] font-extrabold leading-none text-[#f2e3c2]" aria-hidden="true">
        ₦
      </span>
      <span className="text-[11px] font-bold tracking-tight text-[#2a2319]">Bank Transfer</span>
    </div>

    {/* Paystack */}
    <div className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e5dcc9] bg-white px-3 shadow-[0_2px_6px_-4px_rgba(32,26,18,0.14)]" title="Paystack">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
        <rect x="3" y="4" width="5.4" height="16" rx="1.4" fill="#0ba4db" />
        <path d="M10.5 4H14v6.4h3.2V14H14v6h-3.5V4Z" fill="#0ba4db" fillOpacity="0.82" />
        <path d="M15.2 4H20.5v9.2h-5.3V4Z" fill="#1b4f72" />
        <rect x="15.2" y="14.6" width="5.3" height="5.4" rx="1" fill="#0ba4db" />
      </svg>
      <span className="text-[12px] font-extrabold lowercase tracking-tight text-[#1f2937]">paystack</span>
    </div>
  </div>
);
