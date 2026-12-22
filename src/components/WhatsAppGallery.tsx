import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, MessageCircle, X, ZoomIn } from 'lucide-react';
import { Link, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { DEFAULT_REVIEWS_GALLERY } from '../lib/brandDefaults';

interface Props {
  limit?: number;
  layout?: 'full' | 'preview';
  showHeader?: boolean;
  showFooterCta?: boolean;
}

// IMPORTANT: These screenshots are genuine WhatsApp customer conversations.
// They are displayed in their own gallery with natural aspect ratios (never cropped
// with object-cover) and are NEVER mixed into database star-review counts or averages.
export const WhatsAppGallery: React.FC<Props> = ({ limit, layout = 'full', showHeader = true, showFooterCta = true }) => {
  const { config } = useStore();
  const images = useMemo(() => {
    const src = Array.isArray(config.reviewsGallery) ? config.reviewsGallery : DEFAULT_REVIEWS_GALLERY;
    const clean = src.filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
    const base = clean.length ? clean : DEFAULT_REVIEWS_GALLERY;
    return typeof limit === 'number' && limit > 0 ? base.slice(0, limit) : base;
  }, [config.reviewsGallery, limit]);

  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  useEffect(() => {
    if (activeIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIdx(null);
      if (e.key === 'ArrowRight') setActiveIdx((i) => (i === null ? null : (i + 1) % images.length));
      if (e.key === 'ArrowLeft') setActiveIdx((i) => (i === null ? null : (i - 1 + images.length) % images.length));
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [activeIdx, images.length]);

  if (!images.length) return null;

  return (
    <div className="space-y-8">
      {showHeader && (
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.26em] text-[#1f8a4c]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#25d366]/15 text-[#1da851]">
                <MessageCircle size={13} />
              </span>
              Real Conversations Only
            </p>
            <h2 className="mt-3 font-editorial text-3xl font-bold text-ink sm:text-4xl lg:text-[42px]">WhatsApp Customer Feedback Gallery</h2>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-stone-600 sm:text-sm">
              Real screenshots from real WhatsApp chats with Ramat Essence Luxe customers — shared exactly as sent. Tap any screenshot to read every word in full size.
            </p>
          </div>
          {layout === 'preview' && (
            <Link
              to="/reviews"
              className="inline-flex shrink-0 items-center gap-2 text-xs font-bold uppercase tracking-widest text-ink transition hover:text-gold"
            >
              See All Feedback <ArrowRight size={14} />
            </Link>
          )}
        </div>
      )}

      {layout === 'preview' ? (
        <div className="grid grid-cols-2 items-start gap-3 sm:gap-5 lg:grid-cols-4">
          {images.map((src, idx) => (
            <GalleryCard key={`${src}-${idx}`} src={src} index={idx} onOpen={() => setActiveIdx(idx)} />
          ))}
        </div>
      ) : (
        <div className="columns-1 gap-5 sm:columns-2 lg:columns-3 [&>*]:mb-5">
          {images.map((src, idx) => (
            <div key={`${src}-${idx}`} className="break-inside-avoid">
              <GalleryCard src={src} index={idx} onOpen={() => setActiveIdx(idx)} />
            </div>
          ))}
        </div>
      )}

      {showFooterCta && config.contact.whatsappDigits && (
        <div className="flex flex-col items-center justify-between gap-4 border border-gold-soft/40 bg-[#f5f1e7] px-6 py-6 text-center sm:flex-row sm:text-left">
          <div>
            <p className="font-editorial text-xl font-bold text-ink sm:text-2xl">Want your own scent experience to rave about?</p>
            <p className="mt-1 text-xs text-stone-600">Chat directly with us on WhatsApp for scent recommendations and same-day order assistance.</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={waLink(config.contact.whatsappDigits, 'Hello Ramat Essence Luxe! I saw your customer feedback gallery and would love to place an order.')}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#25d366] px-5 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#1ebe5d]"
            >
              <MessageCircle size={15} /> Chat on WhatsApp
            </a>
            {layout === 'preview' && (
              <Link to="/reviews" className="btn-obsidian inline-flex items-center gap-2 px-5 py-3 text-xs font-bold uppercase tracking-wider">
                Full Gallery <ArrowRight size={13} />
              </Link>
            )}
          </div>
        </div>
      )}

      {activeIdx !== null && images[activeIdx] && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="WhatsApp customer feedback screenshot preview"
          onClick={() => setActiveIdx(null)}
        >
          <div className="fixed inset-0 bg-[#0f0c09]/92 backdrop-blur-sm" />
          <div className="relative z-10 flex max-h-[94vh] w-full max-w-4xl flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex w-full items-center justify-between gap-3 text-white">
              <span className="text-xs font-semibold text-gold-soft">
                Real WhatsApp Feedback · Screenshot {activeIdx + 1} of {images.length}
              </span>
              <div className="flex items-center gap-2">
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous screenshot"
                      onClick={() => setActiveIdx((activeIdx - 1 + images.length) % images.length)}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      aria-label="Next screenshot"
                      onClick={() => setActiveIdx((activeIdx + 1) % images.length)}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActiveIdx(null)}
                  aria-label="Close image preview"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-ink transition hover:bg-cream"
                >
                  <X size={15} /> Close
                </button>
              </div>
            </div>
            <div className="flex h-[76vh] max-h-[80vh] w-full items-center justify-center overflow-hidden rounded-sm bg-[#18130e]/50 p-1 sm:p-3">
              <img
                src={images[activeIdx]}
                alt={`Real WhatsApp customer review screenshot ${activeIdx + 1} — Ramat Essence Luxe`}
                className="h-full w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const GalleryCard: React.FC<{ src: string; index: number; onOpen: () => void }> = ({ src, index, onOpen }) => (
  <button
    type="button"
    onClick={onOpen}
    aria-label={`Open WhatsApp customer feedback screenshot ${index + 1}`}
    className="group block w-full overflow-hidden rounded-sm border border-[#e7dfd0] bg-white text-left shadow-[0_6px_20px_rgba(20,16,13,0.05)] transition duration-300 hover:-translate-y-0.5 hover:border-gold/60 hover:shadow-[0_14px_30px_rgba(20,16,13,0.1)]"
  >
    <div className="relative bg-[#efeae2]">
      <img
        src={src}
        alt={`Real WhatsApp customer review ${index + 1} for Ramat Essence Luxe`}
        loading="lazy"
        className="block h-auto w-full object-contain"
      />
      <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-obsidian/80 px-2.5 py-1 text-[10px] font-semibold text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
        <ZoomIn size={11} /> Read full size
      </span>
    </div>
    <div className="flex items-center justify-between gap-1 border-t border-sand/70 bg-white px-2.5 py-2 sm:px-3.5 sm:py-2.5">
      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-ink sm:text-[11px]">
        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-white">
          <MessageCircle size={10} />
        </span>
        <span>WhatsApp Review</span>
      </span>
      <span className="hidden text-[10px] font-medium text-stone-400 min-[380px]:inline">#{String(index + 1).padStart(2, '0')}</span>
    </div>
  </button>
);
