import React from 'react';
import { Star } from 'lucide-react';

export const Stars: React.FC<{ rating: number; size?: number; className?: string }> = ({ rating, size = 14, className = '' }) => {
  const r = Math.max(0, Math.min(5, Number(rating) || 0));
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`${r} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const filled = r >= i - 0.25;
        return (
          <Star
            key={i}
            size={size}
            strokeWidth={1.6}
            className={filled ? 'fill-[#d49a1f] text-[#b98a2f]' : 'text-[#e2d7c3]'}
          />
        );
      })}
    </span>
  );
};
