import React from 'react';

// Clean, simple perfume flacon icon with NO tiny text baked in — designed to stay crisp at header size.
export const BrandIcon: React.FC<{ className?: string; size?: number }> = ({ className = '', size = 40 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    role="img"
    aria-label="Ramat Essence Luxe perfume bottle icon"
    className={`shrink-0 ${className}`}
  >
    <rect x="1.5" y="1.5" width="45" height="45" rx="13" fill="#faf7f1" stroke="#dfd1b0" strokeWidth="1.6" />
    {/* Clean rounded perfume cap */}
    <rect x="18" y="7.5" width="12" height="7.5" rx="2.2" fill="#201a12" />
    <rect x="16.8" y="15.2" width="14.4" height="2.6" rx="1" fill="#b8923f" />
    {/* Neck */}
    <rect x="20" y="17.8" width="8" height="3.5" fill="#ead29a" stroke="#8d6c28" strokeWidth="1" />
    {/* Flacon body with warm golden perfume */}
    <rect x="12" y="21" width="24" height="20" rx="4.5" fill="#f7e2a8" stroke="#8d6c28" strokeWidth="1.8" />
    <path d="M13.5 27.5 H34.5 V37.5 C34.5 38.9 33.4 40 32 40 H16 C14.6 40 13.5 38.9 13.5 37.5 Z" fill="#e7bc53" opacity="0.55" />
    {/* Pure clean ivory label with tiny diamond — zero lettering */}
    <rect x="16.5" y="26" width="15" height="9.5" rx="1.8" fill="#fffdf8" stroke="#e2d3b0" strokeWidth="0.8" />
    <path d="M24 28.2 L26.3 30.7 L24 33.2 L21.7 30.7 Z" fill="#b8923f" />
  </svg>
);
