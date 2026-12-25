import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { MessageCircle } from 'lucide-react';
import { MotionConfig, motion } from 'framer-motion';
import './fonts';
import './index.css';

import { StoreProvider, useStore } from './lib/store';
import { syncTrackingIds, trackPageView } from './lib/analytics';
import { Redirect, useRouteLocation, waLink } from './lib/router';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';

import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductPage } from './pages/ProductPage';
import { DiscoveryPage } from './pages/DiscoveryPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { BlogPage } from './pages/BlogPage';
import { BlogPostPage } from './pages/BlogPostPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { LegalPage } from './pages/LegalPage';
import { AuthPage as LegacyAuthPage, ResetPasswordPage } from './pages/AuthPages';
import { AuthExperience } from './pages/AuthExperience';
import { AccountExperience } from './pages/AccountExperience';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { NotFoundPage } from './pages/NotFoundPage';

const AppRoutes: React.FC = () => {
  const loc = useRouteLocation();
  const { config } = useStore();

  useEffect(() => {
    syncTrackingIds(config.tracking);
  }, [config.tracking?.metaPixelId, config.tracking?.gaMeasurementId]);

  useEffect(() => {
    if (loc.pathname.startsWith('/admin')) return;
    if (!config.tracking?.metaPixelId && !config.tracking?.gaMeasurementId) return;
    const t = setTimeout(() => {
      trackPageView(`${loc.pathname}${loc.search}`);
    }, 100);
    return () => clearTimeout(t);
  }, [loc.pathname, loc.search, config.tracking?.metaPixelId, config.tracking?.gaMeasurementId]);

  useEffect(() => {
    if (loc.hash) {
      const el = document.getElementById(loc.hash.replace('#', ''));
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 80);
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [loc.pathname, loc.hash]);

  const cleanPath = loc.pathname !== '/' && loc.pathname.endsWith('/') ? loc.pathname.slice(0, -1) : loc.pathname;
  const params = new URLSearchParams(loc.search);

  let page: React.ReactNode = null;
  if (cleanPath === '/') page = <HomePage />;
  else if (cleanPath === '/shop' || cleanPath === '/products') page = <ShopPage />;
  else if (cleanPath.startsWith('/product/')) page = <ProductPage key={decodeURIComponent(cleanPath.slice('/product/'.length))} slug={decodeURIComponent(cleanPath.slice('/product/'.length))} />;
  else if (cleanPath === '/discovery' || cleanPath === '/gifts' || cleanPath === '/wholesale') page = <DiscoveryPage />;
  else if (cleanPath === '/reviews') page = <ReviewsPage />;
  else if (cleanPath === '/blog') page = <BlogPage />;
  else if (cleanPath.startsWith('/blog/')) page = <BlogPostPage key={cleanPath.slice('/blog/'.length)} slug={decodeURIComponent(cleanPath.slice('/blog/'.length))} />;
  else if (cleanPath === '/about') page = <AboutPage />;
  else if (cleanPath === '/boutiques') page = <Redirect to="/about" />;
  else if (cleanPath === '/atelier') page = <Redirect to="/discovery" />;
  else if (cleanPath === '/contact') page = <ContactPage />;
  else if (cleanPath === '/privacy') page = <LegalPage kind="privacy" />;
  else if (cleanPath === '/terms') page = <LegalPage kind="terms" />;
  else if (cleanPath === '/delivery-returns' || cleanPath === '/shipping-returns') page = <LegalPage kind="delivery-returns" />;
  else if (cleanPath === '/auth' || cleanPath === '/login' || cleanPath === '/signin') {
    const next = params.get('next') || params.get('returnTo') || '';
    const safeNext = next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/admin') ? next : undefined;
    page = <AuthExperience returnTo={safeNext} />;
  }
  else if (cleanPath === '/account') page = <AccountExperience />;
  else if (cleanPath === '/reset-password') page = <ResetPasswordPage token={params.get('token') || ''} />;
  else if (cleanPath === '/checkout') page = <CheckoutPage />;
  else if (cleanPath === '/order-success' || cleanPath === '/track-order' || cleanPath === '/order-confirmation') page = <OrderSuccessPage />;
  else if (cleanPath === '/payment/callback' || cleanPath === '/checkout/callback') page = <OrderSuccessPage isCallback />;
  else if (cleanPath === '/wishlist') page = <Redirect to="/shop?saved=1" />;
  else page = <NotFoundPage />;

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      {/* Subtle champagne-gold route change sweep */}
      <motion.div
        key={`bar-${loc.pathname}`}
        aria-hidden="true"
        initial={{ scaleX: 0, opacity: 0.85 }}
        animate={{ scaleX: 1, opacity: 0 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="pointer-events-none fixed inset-x-0 top-0 z-[300] h-[2px] origin-left bg-[#b3924d]"
      />
      <Header />
      <main className="min-w-0 flex-1">
        <motion.div
          key={loc.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          {page}
        </motion.div>
      </main>
      <Footer />
      <CartDrawer />
      {config.contact.whatsappDigits && (
        <a
          href={waLink(config.contact.whatsappDigits, 'Hello Ramat Essence Luxe, I have a question about perfume oils.')}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat with Ramat Essence Luxe on WhatsApp"
          className="fixed right-4 bottom-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#1da86a] px-4 py-3 text-xs font-bold text-white shadow-lg transition hover:scale-[1.03] hover:bg-[#178c59] sm:right-6 sm:px-5 sm:py-3.5"
        >
          <MessageCircle size={17} />
          <span className="hidden sm:inline">Chat on WhatsApp</span>
        </a>
      )}
    </div>
  );
};

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <AppRoutes />
      </StoreProvider>
    </MotionConfig>
  );
}
