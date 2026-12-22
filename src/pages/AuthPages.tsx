import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, LogOut, Package, User as UserIcon } from 'lucide-react';
import type { Order, User } from '../lib/types';
import { apiFetch, formatDateNice, formatNgn } from '../lib/api';
import { Link, navigate, waLink } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';

const inputCls = 'mt-1.5 w-full border border-[#dfd5c3] bg-white px-4 py-3 text-sm text-ink outline-none focus:border-gold';

function orderStatusBadge(payment: string, status: string) {
  if (payment === 'paid') return 'bg-emerald-100 text-emerald-800';
  if (payment === 'awaiting_verification') return 'bg-amber-100 text-amber-900';
  if (status === 'cancelled' || payment === 'failed' || payment === 'refunded') return 'bg-red-100 text-red-800';
  return 'bg-stone-200 text-stone-800';
}

export const AuthPage: React.FC<{ returnTo?: string }> = ({ returnTo }) => {
  const { setSession, toast } = useStore();
  usePageMeta('Sign In — Ramat Essence Luxe');
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [showPw, setShowPw] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', password: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setNotice(null);
    try {
      if (mode === 'forgot') {
        const res = await apiFetch<{ message: string; emailConfigured: boolean }>('/api/auth/forgot-password', {
          method: 'POST',
          body: { email: form.email },
        });
        setNotice({ text: res.message, ok: true });
      } else if (mode === 'login') {
        const res = await apiFetch<{ user: User; access_token: string }>('/api/auth/login', {
          method: 'POST',
          body: { email: form.email, password: form.password },
        });
        setSession(res.access_token, res.user);
        toast('Welcome back to Ramat Essence Luxe.', 'success');
        navigate(returnTo || '/account', { replace: true });
      } else {
        const res = await apiFetch<{ user: User; access_token: string }>('/api/auth/register', {
          method: 'POST',
          body: { fullName: form.fullName, email: form.email, password: form.password, phone: form.phone },
        });
        setSession(res.access_token, res.user);
        toast('Your account has been created.', 'success');
        navigate(returnTo || '/account', { replace: true });
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-cream px-5 py-14 sm:py-20">
      <div className="mx-auto max-w-md border border-sand bg-paper p-7 shadow-[0_20px_50px_rgba(20,16,13,0.06)] sm:p-10">
        <div className="text-center">
          <img src="/assets/brand/medallion.png" alt="" className="mx-auto h-16 w-16" />
          <h1 className="mt-4 font-editorial text-4xl font-bold text-ink">
            {mode === 'login' ? 'Welcome Back' : mode === 'signup' ? 'Create Your Account' : 'Reset Password'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-stone-500">
            {mode === 'login'
              ? 'Sign in to track orders faster, manage delivery details and sync your wishlist.'
              : mode === 'signup'
                ? 'Save your delivery details and keep your order history in one place.'
                : 'We will send you a secure password reset link if email is configured on our store.'}
          </p>
        </div>

        {mode !== 'forgot' && (
          <div className="mt-7 grid grid-cols-2 border border-sand bg-cream p-1">
            <button
              type="button"
              onClick={() => { setMode('login'); setErr(''); }}
              className={`py-2.5 text-xs font-bold uppercase tracking-wider transition ${mode === 'login' ? 'bg-obsidian text-white' : 'text-stone-600'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setErr(''); }}
              className={`py-2.5 text-xs font-bold uppercase tracking-wider transition ${mode === 'signup' ? 'bg-obsidian text-white' : 'text-stone-600'}`}
            >
              Register
            </button>
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <>
              <label className="block text-xs font-semibold text-ink">
                Full Name *
                <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className={inputCls} placeholder="Your full name" />
              </label>
              <label className="block text-xs font-semibold text-ink">
                Phone Number (optional)
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} placeholder="080..." />
              </label>
            </>
          )}

          <label className="block text-xs font-semibold text-ink">
            Email Address *
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} placeholder="you@example.com" />
          </label>

          {mode !== 'forgot' && (
            <label className="block text-xs font-semibold text-ink">
              Password {mode === 'signup' ? '(at least 8 characters)' : ''} *
              <div className="relative">
                <input
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  type={showPw ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className={`${inputCls} pr-11`}
                  placeholder="••••••••"
                />
                <button type="button" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute top-1/2 right-3 -translate-y-1/2 text-stone-400 hover:text-ink">
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>
          )}

          {err && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{err}</div>}
          {notice && (
            <div className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs leading-relaxed text-emerald-900">
              {notice.text}
            </div>
          )}

          <button type="submit" disabled={busy} className="btn-gold w-full py-4 text-xs font-bold uppercase tracking-widest">
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign In Securely' : mode === 'signup' ? 'Create Account' : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-5 text-center text-xs">
          {mode !== 'forgot' ? (
            <button type="button" onClick={() => { setMode('forgot'); setErr(''); setNotice(null); }} className="font-semibold text-gold hover:underline">
              Forgot your password?
            </button>
          ) : (
            <button type="button" onClick={() => { setMode('login'); setNotice(null); }} className="font-semibold text-gold hover:underline">
              Back to Sign In
            </button>
          )}
        </div>

        <p className="mt-6 border-t border-sand pt-5 text-center text-xs text-stone-500">
          Just shopping? You never need an account to order —{' '}
          <Link to="/shop" className="font-semibold text-ink underline underline-offset-2">guest checkout is open</Link>.
        </p>
      </div>
    </div>
  );
};

export const ResetPasswordPage: React.FC<{ token: string }> = ({ token }) => {
  usePageMeta('Choose a New Password — Ramat Essence Luxe');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { setMsg({ ok: false, text: 'The two passwords do not match.' }); return; }
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', { method: 'POST', body: { token, password } });
      setMsg({ ok: true, text: res.message });
      setTimeout(() => navigate('/auth', { replace: true }), 1800);
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Could not reset password.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-cream px-5 py-20">
      <form onSubmit={submit} className="mx-auto max-w-md border border-sand bg-paper p-8 sm:p-10">
        <h1 className="font-editorial text-3xl font-bold">Choose a New Password</h1>
        {!token ? (
          <p className="mt-4 text-sm text-red-700">No reset token was found in this link. Please request a fresh password reset link from the Sign In page.</p>
        ) : (
          <div className="mt-5 space-y-4">
            <label className="block text-xs font-semibold">
              New Password (min 8 characters)
              <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
            </label>
            <label className="block text-xs font-semibold">
              Confirm New Password
              <input required minLength={8} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputCls} />
            </label>
          </div>
        )}
        {msg && <div className={`mt-4 border px-4 py-3 text-xs ${msg.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>{msg.text}</div>}
        {token && <button type="submit" disabled={busy} className="btn-gold mt-6 w-full py-3.5 text-xs font-bold uppercase tracking-widest">{busy ? 'Updating…' : 'Save New Password'}</button>}
        <Link to="/auth" className="mt-4 block text-center text-xs text-stone-500 hover:text-gold">Back to Sign In</Link>
      </form>
    </div>
  );
};

export const AccountPage: React.FC = () => {
  const { user, authReady, setSession, logout, toast } = useStore();
  usePageMeta('My Account — Ramat Essence Luxe');
  const [profile, setProfile] = useState({ fullName: '', phone: '', address: '', city: '' });
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const token = typeof window !== 'undefined' ? localStorage.getItem('rel_token') || '' : '';

  const loadOrders = useCallback(async () => {
    const t = localStorage.getItem('rel_token') || '';
    if (!t) return;
    setOrdersLoading(true);
    try {
      const res = await apiFetch<{ orders: Order[] }>('/api/orders/me', { token: t });
      setOrders(res.orders || []);
    } catch (_) {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      setProfile({ fullName: user.fullName || '', phone: user.phone || '', address: user.address || '', city: user.city || '' });
      loadOrders();
    }
  }, [user, loadOrders]);

  useEffect(() => {
    if (authReady && !user) {
      navigate('/auth?next=/account', { replace: true });
    }
  }, [authReady, user]);

  if (!user) {
    return <div className="bg-cream py-24 text-center text-sm text-stone-600">Redirecting to sign in…</div>;
  }
  void token;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProfileMsg(null);
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me', { method: 'PATCH', body: profile, token: localStorage.getItem('rel_token') });
      setSession(localStorage.getItem('rel_token') || '', res.user);
      setProfileMsg({ ok: true, text: 'Profile details saved — next checkout will be pre-filled.' });
    } catch (err) {
      setProfileMsg({ ok: false, text: err instanceof Error ? err.message : 'Could not save profile.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-cream px-5 py-12 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold">My Account</p>
            <h1 className="mt-2 font-editorial text-4xl font-bold text-ink">Hello, {user.fullName ? user.fullName.split(' ')[0] : 'Valued Guest'}</h1>
            <p className="mt-1 text-xs text-stone-500">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={async () => { await logout(); toast('You have been signed out.', 'info'); navigate('/', { replace: true }); }}
            className="inline-flex items-center gap-2 border border-[#dfd5c3] bg-white px-5 py-3 text-xs font-semibold text-ink hover:border-gold"
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>

        <div className="mt-9 grid items-start gap-8 lg:grid-cols-5">
          <form onSubmit={saveProfile} className="border border-sand bg-paper p-6 sm:p-8 lg:col-span-2">
            <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold text-ink"><UserIcon size={20} className="text-gold" /> Delivery Profile</h2>
            <p className="mt-1 text-xs text-stone-500">Saved here, pre-filled at checkout.</p>
            <div className="mt-5 space-y-4">
              <label className="block text-xs font-semibold">Full Name<input value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} className={inputCls} /></label>
              <label className="block text-xs font-semibold">Phone Number<input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className={inputCls} /></label>
              <label className="block text-xs font-semibold">Default Delivery Address<textarea rows={2} value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className={inputCls} /></label>
              <label className="block text-xs font-semibold">City<input value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} className={inputCls} /></label>
            </div>
            {profileMsg && <p className={`mt-4 text-xs ${profileMsg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{profileMsg.text}</p>}
            <button type="submit" disabled={saving} className="btn-obsidian mt-6 w-full py-3.5 text-xs font-bold uppercase tracking-widest">{saving ? 'Saving…' : 'Save Details'}</button>
          </form>

          <div className="border border-sand bg-paper p-6 sm:p-8 lg:col-span-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold text-ink"><Package size={20} className="text-gold" /> My Orders ({orders.length})</h2>
              <button type="button" onClick={loadOrders} className="text-xs font-semibold text-gold hover:underline">Refresh</button>
            </div>
            {ordersLoading ? (
              <p className="mt-6 text-xs text-stone-500">Loading your orders…</p>
            ) : orders.length === 0 ? (
              <div className="mt-6 border border-sand bg-cream p-8 text-center">
                <Lock size={24} className="mx-auto text-gold/60" />
                <p className="mt-3 text-sm font-semibold text-ink">No orders placed yet</p>
                <p className="mt-1 text-xs text-stone-500">Orders placed while signed in — or with this email address — appear here.</p>
                <Link to="/shop" className="btn-gold mt-5 inline-block px-6 py-3 text-xs font-bold uppercase tracking-wider">Start Shopping</Link>
              </div>
            ) : (
              <ul className="mt-6 space-y-4">
                {orders.map((o) => (
                  <li key={o.id} className="border border-sand p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">{o.orderNumber}</p>
                        <p className="text-xs text-stone-500">{formatDateNice(o.createdAt)} · {o.items.length} {o.items.length === 1 ? 'line' : 'lines'}</p>
                      </div>
                      <span className={`px-2.5 py-1 text-[11px] font-bold ${orderStatusBadge(o.paymentStatus, o.orderStatus)}`}>
                        {o.paymentStatus === 'paid' ? 'Paid' : o.paymentStatus === 'awaiting_verification' ? 'Verifying payment' : o.orderStatus} · {o.orderStatus}
                      </span>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-stone-600">
                      {o.items.map((i) => `${i.quantity}× ${i.name} (${i.size})`).join(', ')}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-sm font-bold">{formatNgn(o.totalNgn)}</span>
                      {o.paymentStatus !== 'paid' && (
                        <Link to={`/order-success?order=${encodeURIComponent(o.orderNumber)}`} className="text-xs font-semibold text-gold hover:underline">
                          Pay / Upload Receipt →
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

void waLink;
