import '../fonts';
import '../index.css';

import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BadgePercent,
  Boxes,
  ChevronRight,
  FileText,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  ReceiptText,
  Settings,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { adminFetch, getAdminToken, setAdminToken } from './adminApi';
import { AdminTab, NavigateOptions } from './tabs/OverviewTab';
import { OverviewTab } from './tabs/OverviewTab';
import { OrdersTab } from './tabs/OrdersTab';
import { ProductsTab } from './tabs/ProductsTab';
import { ReviewsTab } from './tabs/ReviewsTab';
import { InboxTab } from './tabs/InboxTab';
import { NewsletterTab } from './tabs/NewsletterTab';
import { InvoicesTab } from './tabs/InvoicesTab';
import { SettingsTab } from './tabs/SettingsTab';
import { BlogAdminTab } from './tabs/BlogAdminTab';

type ExtendedTab = AdminTab | 'customers' | 'wholesale' | 'blog';

const ALL_TABS: ExtendedTab[] = [
  'overview',
  'orders',
  'products',
  'invoices',
  'customers',
  'inbox',
  'reviews',
  'wholesale',
  'blog',
  'marketing',
  'settings',
];

function parseTab(): ExtendedTab {
  try {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab') as ExtendedTab | null;
    if (t && ALL_TABS.includes(t)) return t;
  } catch {
    // ignore
  }
  return 'overview';
}


const NAV_GROUPS: { label: string; items: { id: ExtendedTab; label: string; icon: React.ElementType }[] }[] = [
  {
    label: 'Store Control',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'orders', label: 'Orders & Receipts', icon: ShoppingBag },
      { id: 'products', label: 'Products', icon: Boxes },
      { id: 'invoices', label: 'Invoices', icon: ReceiptText },
      { id: 'customers', label: 'Customers', icon: FileText },
    ],
  },
  {
    label: 'Engagement',
    items: [
      { id: 'inbox', label: 'Contact Inbox', icon: Inbox },
      { id: 'reviews', label: 'Reviews', icon: Star },
      { id: 'wholesale', label: 'Wholesale', icon: BadgePercent },
      { id: 'blog', label: 'Blog Posts', icon: FileText },
      { id: 'marketing', label: 'Newsletter & Emails', icon: MessageSquare },
    ],
  },
  {
    label: 'Configuration',
    items: [{ id: 'settings', label: 'Store Settings', icon: Settings }],
  },
];

const TAB_TITLES: Record<ExtendedTab, string> = {
  overview: 'Overview',
  orders: 'Orders & Payment Receipts',
  products: 'Products & Inventory',
  invoices: 'Invoices',
  customers: 'Customers',
  inbox: 'Contact Inbox',
  reviews: 'Customer Reviews',
  wholesale: 'Wholesale Enquiries',
  blog: 'Journal & Blog Posts',
  marketing: 'Newsletter & Email Center',
  settings: 'Store Settings',
};

const LoginScreen: React.FC<{ onSuccess: (email: string) => void }> = ({ onSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Invalid email or password.');
      if (!data.user || data.user.role !== 'admin') {
        throw new Error('This account does not have administrator access.');
      }
      setAdminToken(data.access_token || data.token || '');
      onSuccess(data.user.email || email);
    } catch (err) {
      setAdminToken('');
      setError(err instanceof Error ? err.message : 'Could not log in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#fff2c2] via-[#fffaf0] to-white px-4 py-12 text-ink">
      <div className="w-full max-w-md rounded-3xl border border-[#ead49b] bg-white p-8 shadow-xl sm:p-10">
        <div className="flex flex-col items-center text-center">
          <img src="/assets/brand/medallion.png" alt="Ramat Essence Luxe" className="h-20 w-20 rounded-full object-contain ring-1 ring-gold/40" />
          <p className="mt-5 font-editorial text-3xl font-bold text-ink">Ramat Essence Luxe</p>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.28em] text-gold">Admin Tab · Store Control</p>
        </div>

        <form onSubmit={submit} className="mt-8 space-y-5">
          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>}
          <label className="block text-xs font-bold uppercase tracking-wider text-ink">
            Admin Email
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourstore.com"
              className="mt-2 w-full rounded-xl border border-[#e2d2ad] bg-[#fffdf8] px-4 py-3 text-sm font-normal text-ink outline-none focus:border-gold"
            />
          </label>
          <label className="block text-xs font-bold uppercase tracking-wider text-ink">
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-2 w-full rounded-xl border border-[#e2d2ad] bg-[#fffdf8] px-4 py-3 text-sm font-normal text-ink outline-none focus:border-gold"
            />
          </label>
          <button type="submit" disabled={busy} className="btn-gold flex w-full items-center justify-center gap-2 py-3.5 text-xs font-bold uppercase tracking-[0.2em]">
            <Lock size={14} /> {busy ? 'Signing In…' : 'Sign In to Studio'}
          </button>
        </form>
        <a href="/" className="mt-6 block text-center text-xs font-semibold text-stone-600 hover:text-gold">← Back to Storefront Website</a>
      </div>
    </div>
  );
};

const AdminApp: React.FC = () => {
  const [phase, setPhase] = useState<'checking' | 'login' | 'ready'>('checking');
  const [adminEmail, setAdminEmail] = useState('');
  const [tab, setTab] = useState<ExtendedTab>(() => parseTab());
  const [focus, setFocus] = useState<NavigateOptions | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const verify = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      setPhase('login');
      return;
    }
    try {
      const res = await adminFetch<{ admin?: { email: string }; user?: { email: string; role?: string }; stats?: { awaitingActionOrders?: number } }>('/api/admin/overview');
      const me = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${getAdminToken()}` },
        credentials: 'include',
      }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const email = me?.user?.email || me?.email || res.user?.email || res.admin?.email || 'Admin';
      setAdminEmail(email);
      setPhase('ready');
      setPendingCount(typeof res.stats?.awaitingActionOrders === 'number' ? res.stats.awaitingActionOrders : 0);
    } catch {
      setAdminToken('');
      setPhase('login');
    }
  }, []);

  useEffect(() => { verify(); }, [verify]);

  useEffect(() => {
    const onPop = () => setTab(parseTab());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (phase === 'ready') window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [tab, phase]);

  const goTab = (next: ExtendedTab) => {
    setTab(next);
    setFocus(null);
    setDrawerOpen(false);
    const url = next === 'overview' ? '/admin' : `/admin?tab=${next}`;
    window.history.pushState({}, '', url);
  };

  const handleOverviewNavigate = (target: AdminTab, opts?: NavigateOptions) => {
    setTab(target);
    setFocus(opts || null);
    setDrawerOpen(false);
    window.history.pushState({}, '', `/admin?tab=${target}`);
  };

  if (phase === 'checking') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#fffaf0] text-gold">
        <img src="/assets/brand/medallion.png" alt="" className="h-20 w-20 animate-pulse rounded-full object-contain" />
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.25em] text-gold">Opening Admin Studio…</p>
      </div>
    );
  }

  if (phase === 'login') return <LoginScreen onSuccess={(email) => { setAdminEmail(email); setPhase('ready'); }} />;

  const sidebar = (
    <div className="flex h-full flex-col border-r border-[#efe3c6] bg-white text-ink">
      <div className="flex items-center justify-between border-b border-[#f2e7cf] bg-[#fffbf2] px-5 py-5">
        <a href="/admin" onClick={(e) => { e.preventDefault(); goTab('overview'); }} className="flex items-center gap-3">
          <img src="/assets/brand/medallion.png" alt="Ramat Essence Luxe seal" className="h-14 w-14 shrink-0 object-contain" />
          <div>
            <p className="font-editorial text-xl font-bold leading-tight text-ink">Ramat Essence Luxe</p>
            <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-gold">Admin Tab</p>
          </div>
        </a>
        <button type="button" onClick={() => setDrawerOpen(false)} className="p-2 text-stone-500 hover:text-ink lg:hidden" aria-label="Close menu">
          <X size={20} />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-stone-500">{group.label}</p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goTab(item.id)}
                    className={`flex w-full items-center justify-between rounded px-3 py-2.5 text-left text-xs font-semibold transition ${
                      active ? 'bg-gold text-obsidian shadow' : 'text-stone-700 hover:bg-[#fff6d8] hover:text-ink'
                    }`}
                  >
                    <span className="flex items-center gap-3"><Icon size={16} /> {item.label}</span>
                    {item.id === 'orders' && pendingCount > 0 ? (
                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? 'bg-white text-ink' : 'bg-amber text-ink'}`}>{pendingCount}</span>
                    ) : active ? <ChevronRight size={14} /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#f2e7cf] bg-[#fffdf8] p-4">
        <p className="truncate px-1 pb-2 text-[11px] text-stone-400">{adminEmail}</p>
        <div className="flex gap-2">
          <a href="/" className="flex-1 rounded-lg bg-[#d3b677] px-3 py-2 text-center text-xs font-bold text-ink hover:bg-[#c4a15d]">
            View Store
          </a>
          <button
            type="button"
            onClick={() => { setAdminToken(''); setPhase('login'); }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e6d8ba] px-3 py-2 text-xs font-semibold text-stone-700 hover:border-red-300 hover:text-red-600"
          >
            <LogOut size={13} /> Logout
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f2ea] text-ink">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">{sidebar}</div>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#e6ddcc] bg-[#fbf8f2]/95 px-4 py-3.5 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setDrawerOpen(true)} className="border border-sand bg-white p-2 lg:hidden" aria-label="Open menu">
              <Menu size={18} />
            </button>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">Ramat Essence Luxe</p>
              <h1 className="font-editorial text-2xl font-bold leading-tight text-ink">{TAB_TITLES[tab]}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-stone-600 sm:gap-3">
            <span className="hidden items-center gap-1.5 font-semibold text-emerald-700 sm:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Database Live
            </span>
            <a href="/" className="rounded-full bg-[#d3b677] px-3 py-1.5 text-[11px] font-bold text-ink shadow-sm transition hover:bg-[#c4a15d] sm:px-4 sm:py-2">
              View Storefront →
            </a>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {tab === 'overview' && <OverviewTab onNavigate={handleOverviewNavigate} />}
          {tab === 'orders' && <OrdersTab focus={focus} onClearFocus={() => setFocus(null)} />}
          {tab === 'products' && <ProductsTab focus={focus} onClearFocus={() => setFocus(null)} />}
          {tab === 'invoices' && <InvoicesTab />}
          {tab === 'inbox' && <InboxTab initialSubTab="messages" />}
          {tab === 'customers' && <InboxTab initialSubTab="customers" />}
          {tab === 'wholesale' && <InboxTab initialSubTab="wholesale" />}
          {tab === 'reviews' && <ReviewsTab />}
          {tab === 'blog' && <BlogAdminTab />}
          {tab === 'marketing' && <NewsletterTab />}
          {tab === 'settings' && <SettingsTab />}
        </main>
      </div>
    </div>
  );
};

const rootEl = document.getElementById('admin-root');
if (rootEl) createRoot(rootEl).render(<AdminApp />);
