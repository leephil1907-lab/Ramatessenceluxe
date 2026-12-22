import React from 'react';

export const ProductCardSkeleton: React.FC = () => (
  <div className="border border-[#ede5d8] bg-paper p-0">
    <div className="skeleton-shimmer aspect-[4/5] w-full" />
    <div className="space-y-3 p-5">
      <div className="skeleton-shimmer h-2.5 w-24 rounded-sm" />
      <div className="skeleton-shimmer h-6 w-3/4 rounded-sm" />
      <div className="skeleton-shimmer h-3 w-full rounded-sm" />
      <div className="flex items-center justify-between pt-2">
        <div className="skeleton-shimmer h-6 w-20 rounded-sm" />
        <div className="skeleton-shimmer h-9 w-20 rounded-sm" />
      </div>
    </div>
  </div>
);

export const ProductGridSkeleton: React.FC<{ count?: number; cols?: string }> = ({ count = 4, cols = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' }) => (
  <div className={`grid ${cols} gap-6`}>
    {Array.from({ length: count }).map((_, i) => (
      <ProductCardSkeleton key={i} />
    ))}
  </div>
);
