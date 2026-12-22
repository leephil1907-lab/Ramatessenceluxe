import React from 'react';
import { useStore } from '../lib/store';

// Clean CAC emblem inspired by the Corporate Affairs Commission seal on Nigerian
// business registration certificates: scalloped teal rosette rim, inner blue ring
// and crisp CAC monogram. Shown purely as a visual mark — never a link or button.
export const CacSealIcon: React.FC<{ size?: number; className?: string }> = ({ size = 34, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    role="img"
    aria-label="CAC emblem"
    className={`shrink-0 ${className}`}
  >
    <defs>
      <path id="cac-rim-top" d="M 18,50 A 32,32 0 1,1 82,50" />
    </defs>
    {/* Scalloped outer rosette */}
    <g fill="#1d8a74">
      {Array.from({ length: 24 }).map((_, i) => {
        const angle = (i * 360) / 24;
        return <circle key={i} cx="50" cy="10" r="6.6" transform={`rotate(${angle} 50 50)`} />;
      })}
      <circle cx="50" cy="50" r="43" />
    </g>
    <circle cx="50" cy="50" r="38" fill="#e9f5f1" />
    <circle cx="50" cy="50" r="34.5" fill="#248f7a" />
    {/* Clean ring text */}
    <text fill="#ffffff" fontSize="7.1" fontWeight="700" fontFamily="'Plus Jakarta Sans', Arial, sans-serif" letterSpacing="0.75">
      <textPath href="#cac-rim-top" startOffset="50%" textAnchor="middle">
        CORPORATE AFFAIRS
      </textPath>
    </text>
    <text x="50" y="79.5" textAnchor="middle" fill="#ffffff" fontSize="5.8" fontWeight="700" fontFamily="'Plus Jakarta Sans', Arial, sans-serif" letterSpacing="0.9">
      COMMISSION
    </text>
    {/* Inner deep-blue CAC core */}
    <circle cx="50" cy="52" r="22.5" fill="#1d5c87" stroke="#f3d27a" strokeWidth="1.3" />
    <path d="M50 33.5 L51.8 37 L55.6 37.4 L52.8 40 L53.6 43.6 L50 41.8 L46.4 43.6 L47.2 40 L44.4 37.4 L48.2 37 Z" fill="#f5d675" />
    <text
      x="50"
      y="59"
      textAnchor="middle"
      fontFamily="Georgia, 'Times New Roman', serif"
      fontWeight="700"
      fontSize="18"
      fill="#ffffff"
      letterSpacing="0.4"
    >
      CAC
    </text>
  </svg>
);

interface CacBadgeProps {
  className?: string;
  tone?: 'cream' | 'white' | 'dark';
  compact?: boolean;
}

/**
 * Purely presentational business-registration badge.
 * Showcases the CAC emblem so visitors know Ramat Essence Luxe is a CAC-registered
 * business — intentionally NOT a button, link, modal trigger or verification prompt.
 */
export const CacBadge: React.FC<CacBadgeProps> = ({ className = '', tone = 'cream', compact = false }) => {
  const { config } = useStore();
  const regNumber = (config.brand.cacRegNumber || '8147467').trim() || '8147467';
  const cacLabel = config.brand.cacLabel || 'CAC Registered Business';

  const tones = {
    cream: 'border-[#e8dfcd] bg-[#fbf9f4] text-ink',
    white: 'border-[#e8dfcd] bg-white text-ink',
    dark: 'border-white/20 bg-[#241e15]/85 text-white',
  };

  if (compact) {
    return (
      <span className={`inline-flex cursor-default items-center gap-2 rounded-full border px-2.5 py-1.5 ${tones[tone]} ${className}`}>
        <CacSealIcon size={22} />
        <span className={`whitespace-nowrap text-[10.5px] font-semibold ${tone === 'dark' ? 'text-[#f6efe2]' : 'text-ink'}`}>
          {cacLabel}
        </span>
      </span>
    );
  }

  return (
    <span className={`inline-flex cursor-default items-center gap-2.5 rounded-full border px-3 py-1.5 text-left ${tones[tone]} ${className}`}>
      <CacSealIcon size={32} />
      <span className="leading-tight">
        <span className={`block text-[11px] font-bold ${tone === 'dark' ? 'text-white' : 'text-ink'}`}>{cacLabel}</span>
        <span className={`block text-[10px] font-medium tracking-wide ${tone === 'dark' ? 'text-[#d8c49a]' : 'text-stone-500'}`}>
          Reg. No. {regNumber}
        </span>
      </span>
    </span>
  );
};
