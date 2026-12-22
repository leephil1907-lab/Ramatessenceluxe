import React, { useEffect, useState } from 'react';
import { Heart, Menu, MessageCircle, Search, ShoppingBag, User, X } from 'lucide-react';
import { Link, navigate, useRouteLocation, waLink } from '../lib/router';
import { useStore } from '../lib/store';
import { formatNgn } from '../lib/api';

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
  const { config, cartCount, setCartOpen, user, wishlist, products } = useStore();
  const loc = useRouteLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [loc.pathname, loc.search]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const isActive = (to: string) => {
    if (to === '/') return loc.pathname === '/';
    return loc.pathname === to || loc.pathname.startsWith(`${to}/`);
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
    setSearchOpen(false);
    setMobileOpen(false);
  };

  const freeThreshold = config.delivery?.freeShippingThresholdNgn || 0;
  const stripText = freeThreshold > 0
    ? `Nationwide delivery in Nigeria · Free delivery on orders over ${formatNgn(freeThreshold)}`
    : 'Nationwide delivery in Nigeria · Concentrated oils & luxury extraits';

  return (
    <>
      <header className="sticky top-0 z-50 w-full shadow-[0_1px_0_rgba(20,16,13,0.06)]">
        <div className="bg-obsidian text-white/80">
          <div className="mx-auto flex max-w-[1360px] items-center justify-between px-4 py-2 text-[11px] sm:px-6 xl:px-8">
            <span className="truncate font-medium tracking-wide">{stripText}</span>
            <div className="hidden items-center gap-4 sm:flex">
              <a
                href={waLink(config.contact.whatsappDigits || config.contact.whatsapp, 'Hello Ramat Essence Luxe, I have a question about your fragrances.')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-white/85 transition hover:text-amber"
              >
                <MessageCircle size={12} /> WhatsApp Concierge
              </a>
              <span className="text-white/25">|</span>
              <span className="font-semibold tracking-wider text-gold-soft">NGN (₦)</span>
            </div>
          </div>
        </div>

        <div className="border-b border-[#ece5d8] bg-paper/95 backdrop-blur-md">
          <div className="mx-auto flex h-[86px] max-w-[1360px] items-center justify-between gap-2 px-3 sm:h-[104px] sm:px-6 xl:gap-4 xl:px-8">
            <div className="flex shrink-0 items-center xl:hidden">
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-sm border border-[#e6decd] bg-cream/60 text-ink transition hover:border-gold sm:h-11 sm:w-11"
              >
                <Menu size={20} />
              </button>
            </div>

            <Link to="/" className="flex min-w-0 items-center gap-2 sm:gap-3.5" aria-label={`${config.brand.name} home`}>
              <img
                src="/assets/brand/medallion.png"
                alt="Ramat Essence Luxe official emblem"
                className="h-[54px] w-[54px] shrink-0 object-contain drop-shadow-[0_3px_10px_rgba(185,138,47,0.32)] sm:h-20 sm:w-20"
              />
              <span className="min-w-0">
                <span className="block font-editorial text-[18px] leading-[1.04] font-bold tracking-tight text-ink sm:text-[29px] xl:text-[28px]">
                  Ramat Essence<span className="hidden sm:inline"> Luxe</span>
                </span>
                <span className="block font-editorial text-[16px] leading-[1.05] font-bold tracking-[0.12em] text-gold sm:hidden">Luxe</span>
                <span className="mt-1 hidden truncate text-[9px] font-semibold uppercase tracking-[0.22em] text-gold sm:block lg:text-[10px] lg:tracking-[0.26em]">
                  {config.brand.slogan || 'Evoke the essence of uniqueness'}
                </span>
              </span>
            </Link>

            <nav className="hidden items-center gap-5 xl:flex xl:shrink-0" aria-label="Primary navigation">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative py-2 text-[14px] transition-colors ${
                    isActive(item.to) ? 'font-bold text-ink' : 'font-medium text-stone-600 hover:text-ink'
                  }`}
                >
                  {item.label}
                  {isActive(item.to) && <span className="absolute inset-x-0 -bottom-1 h-[2px] bg-gold" />}
                </Link>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
              <button
                type="button"
                aria-label="Search fragrances"
                onClick={() => setSearchOpen((v) => !v)}
                className="flex h-10 w-9 items-center justify-center rounded-sm text-ink transition hover:bg-cream sm:h-11 sm:w-11"
              >
                <Search size={19} />
              </button>

              <Link
                to="/shop?saved=1"
                aria-label="Wishlist"
                title={`Wishlist (${wishlist.length})`}
                className="relative hidden h-11 w-11 items-center justify-center text-ink transition hover:bg-cream md:flex"
              >
                <Heart size={19} />
                {wishlist.length > 0 && (
                  <span className="absolute top-1.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[9px] font-bold text-white">
                    {wishlist.length}
                  </span>
                )}
              </Link>

              <Link
                to={user ? '/account' : '/auth'}
                className="hidden items-center gap-2 border border-[#e3dac7] px-3 py-2.5 text-xs font-semibold tracking-wide text-ink transition hover:border-gold xl:inline-flex"
              >
                <User size={14} />
                {user ? (user.fullName ? user.fullName.split(' ')[0] : 'Account') : 'Sign In'}
              </Link>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-sm bg-obsidian px-2.5 py-2.5 text-xs font-semibold tracking-wide text-white transition hover:bg-[#2a231d] sm:gap-2 sm:px-4 sm:py-3"
                aria-label={`Open shopping bag (${cartCount} items)`}
              >
                <ShoppingBag size={15} className="text-white" />
                <span className="hidden sm:inline">Bag</span>
                <span className="font-bold text-amber">({cartCount})</span>
              </button>
            </div>
          </div>

          {searchOpen && (
            <div className="border-t border-[#ece5d8] bg-paper px-4 py-4 sm:px-6 lg:px-10">
              <form onSubmit={submitSearch} className="mx-auto flex max-w-3xl items-center gap-3">
                <div className="relative flex-1">
                  <Search size={17} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-stone-400" />
                  <input
                    type="search"
                    autoFocus
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder={`Search ${products.length || 'our'} fragrances — oud, amber, vanilla, fresh...`}
                    className="w-full border border-[#dfd5c3] bg-white py-3 pr-4 pl-10 text-sm text-ink outline-none focus:border-gold"
                  />
                </div>
                <button type="submit" className="btn-gold px-6 py-3 text-xs font-bold uppercase tracking-wider">Search</button>
                <button type="button" onClick={() => setSearchOpen(false)} aria-label="Close search" className="p-2 text-stone-500">
                  <X size={20} />
                </button>
              </form>
            </div>
          )}
        </div>
      </header>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[110] xl:hidden">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <div className="relative flex h-full w-[86vw] max-w-sm flex-col bg-paper shadow-2xl">
            <div className="flex items-center justify-between border-b border-sand px-5 py-4">
              <div className="flex items-center gap-2.5">
                <img src="/assets/brand/medallion.png" alt="" className="h-11 w-11 object-contain" />
                <span className="font-editorial text-lg font-bold">Ramat Essence Luxe</span>
              </div>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="p-2 text-ink">
                <X size={22} />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-5 py-4" aria-label="Mobile navigation">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`block border-b border-sand/70 py-4 font-editorial text-2xl font-semibold ${isActive(item.to) ? 'text-gold' : 'text-ink'}`}
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-6 flex flex-col gap-3">
                <Link to={user ? '/account' : '/auth'} onClick={() => setMobileOpen(false)} className="flex items-center justify-center gap-2 border border-[#dfd5c3] py-3 text-sm font-semibold text-ink">
                  <User size={15} /> {user ? 'My Account' : 'Sign In / Create Account'}
                </Link>
                <Link to="/shop?saved=1" onClick={() => setMobileOpen(false)} className="flex items-center justify-center gap-2 border border-[#dfd5c3] py-3 text-sm font-semibold text-ink">
                  <Heart size={15} /> Saved Scents ({wishlist.length})
                </Link>
              </div>
            </nav>
            <div className="space-y-1.5 border-t border-sand bg-cream p-5 text-xs text-stone-600">
              <p className="font-bold text-ink">{config.brand.cacLabel || 'CAC Registered Business'}</p>
              <p>Online store · Nationwide delivery in Nigeria</p>
              {config.contact.email && (
                <a href={`mailto:${config.contact.email}`} className="block break-all font-semibold text-ink hover:text-gold">{config.contact.email}</a>
              )}
              <a href={waLink(config.contact.whatsappDigits || config.contact.whatsapp)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 pt-1 font-semibold text-gold">
                <MessageCircle size={14} /> Chat with us on WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
