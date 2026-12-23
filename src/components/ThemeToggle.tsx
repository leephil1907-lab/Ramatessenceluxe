import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

/**
 * Light / dark theme toggle.
 * The `dark` class lives on <html>; the no-flash inline script in index.html
 * applies the saved/system choice before first paint, this component only
 * flips it afterwards and persists the choice in localStorage (`rel-theme`).
 */
export function ThemeToggle({
  labeled = false,
  className = '',
}: {
  labeled?: boolean;
  className?: string;
}) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    // Fallback sync: theme-init.js normally sets the class before paint;
    // this covers any case where it could not run.
    let wantDark = document.documentElement.classList.contains('dark');
    try {
      const stored = localStorage.getItem('rel-theme');
      if (stored === 'dark' || stored === 'light') wantDark = stored === 'dark';
      else if (!stored && window.matchMedia('(prefers-color-scheme: dark)').matches) wantDark = true;
    } catch {
      /* storage unavailable — keep current class */
    }
    document.documentElement.classList.toggle('dark', wantDark);
    setDark(wantDark);
  }, []);

  const toggle = () => {
    const next = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', next);
    setDark(next);
    try {
      localStorage.setItem('rel-theme', next ? 'dark' : 'light');
    } catch {
      /* private mode — theme still applies for this session */
    }
  };

  const ariaLabel = dark ? 'Switch to light theme' : 'Switch to dark theme';

  if (labeled) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={ariaLabel}
        aria-pressed={dark}
        title={ariaLabel}
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#e5dac4] bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-gold hover:text-gold ${className}`}
      >
        {dark ? <Sun size={14} /> : <Moon size={14} />}
        {dark ? 'Light' : 'Dark'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={ariaLabel}
      aria-pressed={dark}
      title={ariaLabel}
      className={`h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-cream hover:text-gold sm:h-10 sm:w-10 ${className}`}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
