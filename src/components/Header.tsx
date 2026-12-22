import React, { useEffect, useState } from 'react';
import { ChevronRight, Heart, Menu, MessageCircle, Search, ShoppingBag, Sparkles, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, navigate, useRouteLocation, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { CacBadge } from './CacBadge';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Shop', to: '/shop' },
  { label: 'Discovery', to: '/discovery' },
  { label: 'Reviews', to: '/reviews' },
  { label: 'Blog', to: '/blog' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export const Header: React.FC = () => {
  const { cartCount, config, user, wishlist, setCartOpen } = useStore();
  const loc = useRouteLocation();
  const pathname = loc.pathname;
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchVal, setSearchVal] = useState('');

  useEffect(() => {
    setOpen(false);
    setSearchOpen(false);
  }, [loc.key]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const closeAndGo = () => {
    setOpen(false);
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchVal.trim();
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
    setSearchOpen(false);
    setOpen(false);
  };

  const freeThreshold = config.delivery?.freeShippingThresholdNgn || 120000;

  return (
    <>
      <header className="sticky top-0 z-[90] w-full bg-white/98 shadow-[0_4px_24px_-14px_rgba(185,138,47,0.3)] backdrop-blur-md">
        {/* Top sunny gold ribbon */}
        <div className="border-b border-[#ecd179] bg-gradient-to-r from-[#f7bf17] via-[#ffd55c] to-[#f7bf17] text-ink">
          <div className="mx-auto flex h-9 max-w-[1380px] items-center justify-between gap-2 px-3 text-[10.5px] font-bold sm:px-6 sm:text-xs">
            <p className="truncate tracking-wide">{config.brand.slogan || 'Evoke the essence of uniqueness'}</p>
            <div className="flex shrink-0 items-center gap-3 sm:gap-5">
              <span className="hidden md:inline text-[11px] font-semibold text-[#4d3609]">
                Free delivery on orders over ₦{freeThreshold.toLocaleString('en-NG')}
              </span>
              <a
                href={waLink(config.contact.whatsapp, 'Hello Ramat Essence Luxe! I would love help choosing a fragrance.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-ink transition hover:opacity-80"
              >
                <MessageCircle size={12} /> <span className="hidden sm:inline">Chat on</span> WhatsApp
              </a>
            </div>
          </div>
        </div>

        {/* Main bar: logo strictly LEFT, actions + menu strictly RIGHT */}
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-2 px-3 sm:h-20 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-2.5" aria-label="Ramat Essence Luxe home">
            <img
              src="/assets/brand/medallion.png"
              alt="Ramat Essence Luxe crest"
              className="h-9 w-9 shrink-0 rounded-full object-contain sm:h-12 sm:w-12"
            />
            <span className="flex min-w-0 flex-col leading-none">
              <span className="truncate font-editorial text-[16px] font-bold tracking-[0.04em] text-ink sm:text-[22px]">
                RAMAT ESSENCE
              </span>
              <span className="mt-0.5 text-[8.5px] font-bold tracking-[0.34em] text-gold sm:text-[10px]">
                LUXE · PERFUMERY
              </span>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-5 xl:flex 2xl:gap-7" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => {
              const isActive = pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative py-2 text-[13px] font-semibold tracking-wide transition ${
                    isActive ? 'text-gold' : 'text-ink/80 hover:text-gold'
                  }`}
                >
                  {item.label}
                  {isActive && <span className="absolute inset-x-0 -bottom-0.5 mx-auto h-[2.5px] rounded-full bg-amber" />}
                </Link>
              );
            })}
          </nav>

          {/* Right icon cluster */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search fragrances"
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
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e7d29c] bg-[#fffbf0] px-2.5 text-xs font-bold text-ink transition hover:border-gold hover:bg-amber sm:h-10 sm:px-3.5"
            >
              <ShoppingBag size={17} />
              <span className="tabular-nums">{cartCount}</span>
            </button>
            {/* Hamburger strictly on the right for mobile & tablet */}
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              aria-expanded={open}
              className="ml-0.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#f7bf17] text-ink shadow-sm transition hover:bg-[#f2b20c] xl:hidden"
            >
              <Menu size={21} />
            </button>
          </div>
        </div>

        {/* Slim desktop sub-bar with CAC verified badge + quick scent links */}
        <div className="hidden border-t border-[#f5ebd3] bg-[#fffdf8] xl:block">
          <div className="mx-auto flex h-10 max-w-[1380px] items-center justify-between px-8">
            <div className="flex items-center gap-5 text-[11.5px] font-medium text-stone-600">
              <span className="inline-flex items-center gap-1 font-semibold text-gold"><Sparkles size={12} /> Shop by collection:</span>
              <Link to="/shop?category=Eau%20de%20Parfum" className="transition hover:text-gold">Eau de Parfum</Link>
              <Link to="/shop?category=Perfume%20Oils" className="transition hover:text-gold">Pure Perfume Oils</Link>
              <Link to="/shop?category=Discovery%20Sets" className="transition hover:text-gold">Gift & Discovery Sets</Link>
              <Link to="/shop" className="transition hover:text-gold">All Scents</Link>
              <Link to="/discovery" className="font-semibold text-ink transition hover:text-gold">Discovery Guide →</Link>
            </div>
            <CacBadge compact tone="white" className="!py-1" />
          </div>
        </div>

        {/* Inline search bar */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden border-t border-[#f0e3c6] bg-cream"
            >
              <form onSubmit={submitSearch} className="mx-auto flex max-w-xl items-center gap-2 px-4 py-3">
                <input
                  type="search"
                  value={searchVal}
                  onChange={(e) => setSearchVal(e.target.value)}
                  placeholder="Search oud, vanilla, oils, gift sets..."
                  aria-label="Search store products"
                  autoFocus
                  className="min-w-0 flex-1 rounded-full border border-[#e4d2a3] bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-gold"
                />
                <button type="submit" className="btn-gold shrink-0 rounded-full px-4 py-2.5 text-xs font-bold uppercase tracking-wider">Search</button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Right-side slide-in drawer (mobile & tablet) */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-[210] bg-[#3b2c10]/45 backdrop-blur-[2px] xl:hidden"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="fixed inset-y-0 right-0 z-[220] flex w-[min(88vw,360px)] flex-col bg-white shadow-2xl xl:hidden"
              aria-label="Mobile menu"
            >
              <div className="flex items-center justify-between border-b border-[#f2e6cb] bg-[#fffaf0] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <img src="/assets/brand/medallion.png" alt="" className="h-9 w-9 rounded-full object-contain" />
                  <div>
                    <p className="font-editorial text-lg font-bold leading-none text-ink">Ramat Essence Luxe</p>
                    <p className="mt-1 text-[10px] font-semibold tracking-wider text-gold">{config.brand.tagline}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink shadow-sm"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4">
                <div className="mb-4">
                  <CacBadge tone="white" className="w-full !justify-start !rounded-xl" />
                </div>

                <nav className="flex flex-col divide-y divide-[#f5ecda]" aria-label="Mobile navigation">
                  {NAV_LINKS.map((item) => {
                    const isActive = pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to));
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={closeAndGo}
                        className={`flex items-center justify-between py-3.5 text-[15px] font-semibold transition ${isActive ? 'text-gold' : 'text-ink'}`}
                      >
                        {item.label}
                        <ChevronRight size={16} className="text-gold" />
                      </Link>
                    );
                  })}
                </nav>

                <div className="mt-5 rounded-2xl border border-[#f0e0b9] bg-cream p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-gold">Popular Categories</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {['Eau de Parfum', 'Perfume Oils', 'Discovery Sets'].map((cat) => (
                      <Link
                        key={cat}
                        to={`/shop?category=${encodeURIComponent(cat)}`}
                        onClick={closeAndGo}
                        className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink ring-1 ring-[#ead8aa]"
                      >
                        {cat}
                      </Link>
                    ))}
                  </div>
                </div>

                <Link to="/account" onClick={closeAndGo} className="mt-4 flex items-center gap-2 text-sm font-semibold text-ink hover:text-gold">
                  <User size={16} className="text-gold" /> {user ? 'My Account' : 'Sign In / Create Account'}
                </Link>
              </div>

              <div className="border-t border-[#f0e3c6] bg-[#fffdf7] p-4">
                <a
                  href={waLink(config.contact.whatsapp, 'Hello Ramat Essence Luxe! Please help me pick a fragrance.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-gold flex w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-bold uppercase tracking-wider"
                >
                  <MessageCircle size={15} /> Shop on WhatsApp
                </a>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
