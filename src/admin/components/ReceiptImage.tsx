import React, { useEffect, useState } from 'react';
import { ImageOff, Loader2 } from 'lucide-react';
import { fetchAuthedObjectUrl } from '../adminApi';

const cache = new Map<string, string>();

export const ReceiptImage: React.FC<{ src: string; alt?: string; className?: string; onClick?: () => void }> = ({ src, alt = 'Transfer receipt', className = '', onClick }) => {
  const [url, setUrl] = useState<string>(() => cache.get(src) || '');
  const [loading, setLoading] = useState(!url);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let active = true;
    const cached = cache.get(src);
    if (cached) {
      setUrl(cached);
      setLoading(false);
      setErr(false);
      return;
    }
    setLoading(true);
    setErr(false);
    fetchAuthedObjectUrl(src)
      .then(({ url: objUrl }) => {
        if (!active) { URL.revokeObjectURL(objUrl); return; }
        cache.set(src, objUrl);
        setUrl(objUrl);
        setErr(false);
      })
      .catch(() => { if (active) setErr(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [src]);

  if (loading) {
    return (
      <div className={`flex items-center justify-center bg-cream ${className}`}>
        <Loader2 size={16} className="animate-spin text-gold" />
      </div>
    );
  }
  if (err || !url) {
    return (
      <div className={`flex flex-col items-center justify-center bg-cream text-stone-400 ${className}`}>
        <ImageOff size={16} />
        <span className="mt-1 text-[9px]">Unavailable</span>
      </div>
    );
  }
  return <img src={url} alt={alt} onClick={onClick} className={`${className} ${onClick ? 'cursor-zoom-in' : ''}`} />;
};

export function invalidateReceiptCache(src: string) {
  const u = cache.get(src);
  if (u) { URL.revokeObjectURL(u); cache.delete(src); }
}
