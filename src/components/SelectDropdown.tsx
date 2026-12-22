import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectDropdownProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  variant?: 'pill' | 'field';
  className?: string;
}

/**
 * Website-styled dropdown list (white/ivory card, champagne hairline, gold check).
 * Replaces native <select> elements so options open in the site's own design rather
 * than breaking out into the browser/OS black popup dialog on mobile devices.
 */
export const SelectDropdown: React.FC<SelectDropdownProps> = ({
  value,
  options,
  onChange,
  ariaLabel,
  variant = 'pill',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(() => Math.max(0, options.findIndex((o) => o.value === value)));
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const selected = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    if (!open) return;
    setHighlight(Math.max(0, options.findIndex((o) => o.value === value)));
    const onDocDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, options, value]);

  const choose = (val: string) => {
    onChange(val);
    setOpen(false);
    btnRef.current?.focus();
  };

  const onBtnKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => (h + 1) % options.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => (h - 1 + options.length) % options.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const opt = options[highlight];
      if (opt) choose(opt.value);
    }
  };

  const triggerCls =
    variant === 'field'
      ? 'flex w-full items-center justify-between gap-2 rounded-xl border border-[#e2d7c2] bg-[#fffdf9] px-3.5 py-3 text-left text-xs font-semibold text-ink transition hover:border-[#c9b283] focus:border-gold focus:bg-white focus:outline-none'
      : 'flex w-full items-center justify-between gap-2 rounded-full border border-[#e6dcc8] bg-[#fcfaf5] px-3.5 py-2.5 text-left text-xs font-semibold text-ink transition hover:border-[#c9b283] hover:bg-white focus:border-gold focus:outline-none sm:px-4';

  return (
    <div ref={rootRef} className={`relative ${variant === 'field' ? 'mt-1.5' : ''} ${className}`}>
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onBtnKeyDown}
        className={triggerCls}
      >
        <span className="min-w-0 flex-1 truncate">{selected ? selected.label : 'Select'}</span>
        <ChevronDown size={15} className={`shrink-0 text-gold transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute left-0 right-0 top-full z-[120] mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[#e5dac3] bg-white p-1.5 shadow-[0_18px_40px_-18px_rgba(32,26,18,0.26)]"
          >
            <ul role="listbox" aria-label={ariaLabel} className="space-y-0.5">
              {options.map((opt, i) => {
                const isSelected = opt.value === value;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => choose(opt.value)}
                      onMouseEnter={() => setHighlight(i)}
                      className={`flex w-full items-start justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-xs leading-snug transition ${
                        isSelected
                          ? 'bg-[#f5efe3] font-bold text-ink'
                          : i === highlight
                            ? 'bg-[#faf7f0] font-semibold text-ink'
                            : 'font-medium text-stone-700 hover:bg-[#faf7f0]'
                      }`}
                    >
                      <span className="min-w-0 break-words">{opt.label}</span>
                      {isSelected && <Check size={14} className="mt-0.5 shrink-0 text-gold" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
