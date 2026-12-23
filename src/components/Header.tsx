import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Heart, Menu, MessageCircle, Search, ShoppingBag, Sparkles, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, navigate, useRouteLocation, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { ThemeToggle } from './ThemeToggle';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Shop', to: '/shop' },
  { label: 'Discovery', to: '/discovery' },
  { label: 'Reviews', to: '/reviews' },
  { label: 'Blog', to: '/blog' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

const MOBILE_CATEGORIES = [
  { label: 'Perfume Oils', category: 'Perfume Oils' },
  { label: 'Eau de Parfum', category: 'Eau de Parfum' },
  { label: 'Discovery Sets', category: 'Discovery Sets' },
];

export const Header: React.FC = () => {
  const { cartCount, config, user, wishlist, setCartOpen } = useStore();
  const loc = useRouteLocation();
  const pathname = loc.pathname;
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchVal, setSearchVal] = useState('');
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpen(false);
    setSearchOpen(false);
  }, [loc.key]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchVal.trim();
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
    setSearchOpen(false);
    setOpen(false);
  };

  return (
    <header ref={headerRef} className="sticky top-0 z-[90] w-full border-b border-[#efe8da] bg-white/98 shadow-[0_4px_20px_-16px_rgba(45,34,16,0.22)] backdrop-blur-md">
      {/* Slim espresso ribbon — understated, executive look instead of bright yellow */}
      <div className="bg-[#241d14] text-[#f2ebdd]">
        <div className="mx-auto flex h-8 max-w-[1380px] items-center justify-between gap-3 px-3 text-[10.5px] font-medium tracking-wide sm:h-9 sm:px-6 sm:text-xs">
          <p className="truncate text-[#e9decb]">{config.brand.slogan || 'Evoke the essence of uniqueness'}</p>
          <a
            href={waLink(config.contact.whatsapp || config.contact.whatsappDigits, 'Hello Ramat Essence Luxe! I would like to place an order.')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-[#f6efe2] transition hover:text-white"
          >
            <MessageCircle size={12} /> <span className="hidden sm:inline">Order on</span> WhatsApp
          </a>
        </div>
      </div>

      {/* Main bar: logo left, actions + menu right */}
      <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-2 px-3 sm:h-[74px] sm:px-6 lg:px-8">
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-2.5" aria-label="Ramat Essence Luxe home">
          <img src="/assets/brand/medallion.png" alt="Ramat Essence Luxe crest" className="h-10 w-10 shrink-0 rounded-full object-contain sm:h-12 sm:w-12" />
          <span className="whitespace-nowrap font-editorial text-[17px] font-bold leading-none tracking-[0.01em] text-ink sm:text-[24px]">
            Ramat Essence <span className="italic text-gold">Luxe</span>
          </span>
        </Link>

        {/* Desktop nav with smooth animated underline */}
        <nav className="hidden items-center gap-5 xl:flex 2xl:gap-7" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => {
            const isActive = pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to));
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative py-2 text-[13px] font-semibold tracking-wide transition-colors ${
                  isActive ? 'text-gold' : 'text-stone-700 hover:text-gold'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="desktop-nav-underline"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-x-0 -bottom-0.5 mx-auto h-[2px] rounded-full bg-gold"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right icon cluster */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <ThemeToggle className="hidden sm:flex" />
          <button
            type="button"
            onClick={() => { setSearchOpen((v) => !v); setOpen(false); }}
            aria-label="Search fragrances"
            aria-expanded={searchOpen}
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-cream hover:text-gold sm:h-10 sm:w-10"
          >
            <Search size={19} />
          </button>
          <Link
            to="/shop?saved=1"
            aria-label="Saved fragrances"
            className="relative hidden h-10 w-10 items-center justify-center rounded-full text-ink transition hover:bg-cream hover:text-gold md:flex"
          >
            <Heart size={19} />
            {wishlist.length > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[9px] font-bold text-white">
                {wishlist.length}
              </span>
            )}
          </Link>
          <Link
            to={user ? '/account' : '/auth'}
            aria-label={user ? 'My account' : 'Sign in'}
            className="hidden h-10 w-10 items-center justify-center rounded-full text-ink transition hover:bg-cream hover:text-gold sm:flex xl:w-auto xl:gap-1.5 xl:px-3"
          >
            <User size={19} className="shrink-0" />
            <span className="hidden text-xs font-semibold 2xl:inline">{user ? (user.fullName ? user.fullName.split(' ')[0] : 'Account') : 'Sign In'}</span>
          </Link>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Open shopping bag (${cartCount} items)`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e3d8c1] bg-white px-2.5 text-xs font-bold text-ink transition hover:border-gold hover:bg-cream sm:h-10 sm:px-3.5"
          >
            <ShoppingBag size={17} />
            <span className="tabular-nums">{cartCount}</span>
          </button>
          {/* Hamburger on the right — clean white button matching header */}
          <button
            type="button"
            onClick={() => { setOpen((v) => !v); setSearchOpen(false); }}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-menu-dropdown"
            className={`ml-0.5 flex h-10 w-10 items-center justify-center rounded-full border transition xl:hidden ${
              open ? 'border-gold bg-[#faf5e8] text-gold' : 'border-[#e3d8c1] bg-white text-ink hover:bg-cream'
            }`}
          >
            {open ? <X size={20} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {/* Slim desktop sub-bar with collection links */}
      <div className="hidden border-t border-[#f3ede1] bg-[#fdfbf7] xl:block">
        <div className="mx-auto flex h-10 max-w-[1380px] items-center justify-between px-8">
          <div className="flex items-center gap-5 text-[12px] font-medium text-stone-600">
            <span className="inline-flex items-center gap-1 font-semibold text-gold"><Sparkles size={12} /> Shop by collection:</span>
            <Link to="/shop?category=Perfume%20Oils" className="transition hover:text-gold">Perfume Oils</Link>
            <Link to="/shop?category=Eau%20de%20Parfum" className="transition hover:text-gold">Eau de Parfum</Link>
            <Link to="/shop?category=Discovery%20Sets" className="transition hover:text-gold">Discovery Sets</Link>
            <Link to="/shop" className="transition hover:text-gold">All Scents</Link>
            <Link to="/discovery" className="font-semibold text-ink transition hover:text-gold">Retail &amp; Wholesale Guide →</Link>
          </div>
          <Link to="/delivery-returns" className="text-[11.5px] font-medium text-stone-600 transition hover:text-gold">Delivery Fees &amp; Returns</Link>
        </div>
      </div>

      {/* Inline search bar */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-[#efe7d6] bg-[#fcfaf5]"
          >
            <form onSubmit={submitSearch} className="mx-auto flex max-w-xl items-center gap-2 px-4 py-3">
              <input
                type="search"
                value={searchVal}
                onChange={(e) => setSearchVal(e.target.value)}
                placeholder="Search oud, vanilla, perfume oils..."
                aria-label="Search store products"
                autoFocus
                className="min-w-0 flex-1 rounded-full border border-[#e0d3b8] bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-gold"
              />
              <button type="submit" className="btn-obsidian shrink-0 rounded-full px-4 py-2.5 text-xs font-bold uppercase tracking-wider">Search</button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile menu — an inline white dropdown attached to the header, maintaining site design */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="mobile-menu-dropdown"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-[#efe7d6] bg-white xl:hidden"
            aria-label="Mobile menu"
          >
            <div className="max-h-[calc(100dvh-120px)] overflow-y-auto bg-white px-4 pb-5 pt-3 shadow-[0_24px_36px_-24px_rgba(32,26,18,0.2)] sm:px-6">
              {/* Quick search inside menu */}
              <form onSubmit={submitSearch} className="mb-3 flex items-center gap-2 rounded-full border border-[#e7dcc6] bg-[#fcfaf5] px-3.5 py-2">
                <Search size={15} className="shrink-0 text-gold" />
                <input
                  type="search"
                  value={searchVal}
                  onChange={(e) => setSearchVal(e.target.value)}
                  placeholder="Search perfume oils, oud, vanilla..."
                  aria-label="Search in mobile menu"
                  className="min-w-0 flex-1 bg-transparent py-0.5 text-xs text-ink outline-none placeholder:text-stone-400 sm:text-sm"
                />
              </form>

              <nav className="divide-y divide-[#f1eadc]" aria-label="Mobile navigation">
                {NAV_LINKS.map((item, i) => {
                  const isActive = pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to));
                  return (
                    <motion.div
                      key={item.to}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.025 * i, duration: 0.2 }}
                    >
                      <Link
                        to={item.to}
                        onClick={() => setOpen(false)}
                        className={`flex items-center justify-between py-3 text-[14px] font-semibold transition ${
                          isActive ? 'text-gold' : 'text-ink hover:text-gold'
                        }`}
                      >
                        <span>{item.label}</span>
                        <ChevronRight size={15} className="text-gold/80" />
                      </Link>
                    </motion.div>
                  );
                })}
              </nav>

              <div className="mt-3 rounded-xl border border-[#eee5d3] bg-[#fcfaf5] p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold">Shop Categories</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {MOBILE_CATEGORIES.map((c) => (
                    <Link
                      key={c.category}
                      to={`/shop?category=${encodeURIComponent(c.category)}`}
                      onClick={() => setOpen(false)}
                      className="rounded-full border border-[#e5dac4] bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-gold hover:bg-[#f7f2e6]"
                    >
                      {c.label}
                    </Link>
                  ))}
                  <Link
                    to="/discovery"
                    onClick={() => setOpen(false)}
                    className="rounded-full border border-[#e5dac4] bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-gold hover:bg-[#f7f2e6]"
                  >
                    Wholesale
                  </Link>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-ink">Appearance</span>
                <ThemeToggle labeled />
              </div>

              <div className="mt-3 px-1">
                <Link to={user ? '/account' : '/auth'} onClick={() => setOpen(false)} className="flex items-center gap-2 text-xs font-semibold text-ink hover:text-gold">
                  <User size={15} className="text-gold" /> {user ? 'My Account' : 'Sign In / Create Account'}
                </Link>
              </div>

              <a
                href={waLink(config.contact.whatsapp || config.contact.whatsappDigits, 'Hello Ramat Essence Luxe! Please help me choose a perfume oil.')}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-obsidian mt-3 flex w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-bold uppercase tracking-wider"
              >
                <MessageCircle size={15} /> Order on WhatsApp
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
