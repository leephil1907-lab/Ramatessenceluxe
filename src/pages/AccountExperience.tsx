import React, { useCallback, useEffect, useState } from 'react';
import { LogOut, MapPin, Package, RefreshCw, UserRound } from 'lucide-react';
import type { Order, User } from '../lib/types';
import { apiFetch, formatDateNice, formatNgn } from '../lib/api';
import { Link, navigate } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';

const input = 'mt-2 w-full min-h-12 border border-[#e4dac7] bg-white px-4 py-3 text-sm text-[#28231c] outline-none transition focus:border-[#b3924d] focus:ring-2 focus:ring-[#b3924d]/15';
const label = 'block text-[11px] font-semibold uppercase tracking-[.12em] text-[#51483b]';
export const AccountExperience: React.FC = () => {
  const { user, authReady, setSession, logout, toast } = useStore();
  usePageMeta('My Account — Ramat Essence Luxe');
  const [profile, setProfile] = useState({ fullName: '', phone: '', address: '', addressLine2: '', city: '', state: '', postalCode: '', country: 'Nigeria' });
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const loadOrders = useCallback(async () => {
    const token = localStorage.getItem('rel_token') || '';
    if (!token) return;
    setLoadingOrders(true);
    try { const result = await apiFetch<{ orders: Order[] }>('/api/orders/me', { token }); setOrders(result.orders || []); }
    catch (_) { setOrders([]); }
    finally { setLoadingOrders(false); }
  }, []);

  useEffect(() => {
    if (user) {
      setProfile({ fullName: user.fullName || '', phone: user.phone || '', address: user.address || '', addressLine2: user.addressLine2 || '', city: user.city || '', state: user.state || '', postalCode: user.postalCode || '', country: user.country || 'Nigeria' });
      loadOrders();
    }
  }, [user, loadOrders]);
  useEffect(() => { if (authReady && !user) navigate('/auth?next=/account', { replace: true }); }, [authReady, user]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setMessage(null);
    try {
      const token = localStorage.getItem('rel_token') || '';
      const result = await apiFetch<{ user: User }>('/api/auth/me', { method: 'PATCH', body: profile, token });
      setSession(token, result.user); setMessage({ ok: true, text: 'Your profile and billing address have been saved.' });
    } catch (err) { setMessage({ ok: false, text: err instanceof Error ? err.message : 'Could not save your details.' }); }
    finally { setSaving(false); }
  };

  if (!user) return <div className="bg-[#f5f1e8] py-24 text-center text-sm text-[#766d60]">Loading your account…</div>;
  return <div className="min-h-[70vh] bg-[#f5f1e8] px-4 py-9 sm:px-7 sm:py-14 lg:px-10">
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-5 border-b border-[#ded3bf] pb-7">
        <div><p className="text-[10px] font-bold uppercase tracking-[.25em] text-[#a27d35]">Your Ramat account</p><h1 className="mt-2 font-editorial text-4xl font-semibold text-[#28231c] sm:text-5xl">Hello, {user.fullName?.split(' ')[0] || 'there'}.</h1><p className="mt-2 text-sm text-[#82796b]">{user.email}</p></div>
        <button onClick={async () => { await logout(); toast('You have been signed out.', 'info'); navigate('/', { replace: true }); }} className="inline-flex items-center gap-2 border border-[#d9cdb8] bg-white px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#28231c] hover:border-[#b3924d]"><LogOut size={15}/> Sign out</button>
      </header>
      <div className="mt-8 grid items-start gap-7 lg:grid-cols-[.95fr_1.05fr]">
        <form onSubmit={save} className="border border-[#e4dac7] bg-[#fffdf8] p-5 shadow-[0_12px_40px_rgba(44,35,20,.05)] sm:p-8">
          <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center bg-[#f5f1e8] text-[#a27d35]"><UserRound size={19}/></span><div><h2 className="font-editorial text-2xl font-semibold text-[#28231c]">Personal details</h2><p className="text-xs text-[#8a8173]">Keep your contact information current.</p></div></div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className={label}>Full name<input required value={profile.fullName} onChange={e=>setProfile({...profile,fullName:e.target.value})} className={input}/></label>
            <label className={label}>Email address<input readOnly value={user.email} className={input+' bg-[#f7f3eb] text-[#81796d]'} /><span className="mt-1 block text-[10px] font-normal normal-case tracking-normal text-[#938978]">Used for order updates and account access.</span></label>
            <label className={label+' sm:col-span-2'}>Phone number<input type="tel" autoComplete="tel" value={profile.phone} onChange={e=>setProfile({...profile,phone:e.target.value})} className={input} placeholder="+234…"/></label>
          </div>
          <div className="mt-8 border-t border-[#eee7db] pt-6">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center bg-[#f5f1e8] text-[#a27d35]"><MapPin size={19}/></span><div><h2 className="font-editorial text-2xl font-semibold text-[#28231c]">Billing address</h2><p className="text-xs text-[#8a8173]">Save your preferred billing details. Delivery can be different at checkout.</p></div></div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className={label+' sm:col-span-2'}>Street address<input autoComplete="address-line1" value={profile.address} onChange={e=>setProfile({...profile,address:e.target.value})} className={input} placeholder="House number and street name"/></label>
              <label className={label+' sm:col-span-2'}>Apartment, suite or unit<input autoComplete="address-line2" value={profile.addressLine2} onChange={e=>setProfile({...profile,addressLine2:e.target.value})} className={input} placeholder="Optional"/></label>
              <label className={label}>City / town<input autoComplete="address-level2" value={profile.city} onChange={e=>setProfile({...profile,city:e.target.value})} className={input} placeholder="City"/></label>
              <label className={label}>State / region<input autoComplete="address-level1" value={profile.state} onChange={e=>setProfile({...profile,state:e.target.value})} className={input} placeholder="State"/></label>
              <label className={label}>Postal code<input autoComplete="postal-code" value={profile.postalCode} onChange={e=>setProfile({...profile,postalCode:e.target.value})} className={input} placeholder="Postal code"/></label>
              <label className={label}>Country<input autoComplete="country-name" value={profile.country} onChange={e=>setProfile({...profile,country:e.target.value})} className={input} placeholder="Country"/></label>
            </div>
          </div>
          {message && <p role="status" className={'mt-5 border px-4 py-3 text-xs '+(message.ok?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-red-200 bg-red-50 text-red-800')}>{message.text}</p>}
          <button disabled={saving} className="mt-6 min-h-13 w-full bg-[#28231c] px-5 py-4 text-xs font-bold uppercase tracking-[.17em] text-white transition hover:bg-[#9a783b] disabled:opacity-60">{saving?'Saving details…':'Save personal & billing details'}</button>
        </form>
        <section className="border border-[#e4dac7] bg-[#fffdf8] p-5 shadow-[0_12px_40px_rgba(44,35,20,.05)] sm:p-8">
          <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center bg-[#f5f1e8] text-[#a27d35]"><Package size={19}/></span><div><h2 className="font-editorial text-2xl font-semibold text-[#28231c]">Order history</h2><p className="text-xs text-[#8a8173]">{orders.length} orders associated with your account</p></div></div><button type="button" onClick={loadOrders} aria-label="Refresh orders" className="p-2 text-[#9a783b] hover:bg-[#f5f1e8]"><RefreshCw size={16}/></button></div>
          {loadingOrders?<p className="mt-7 text-sm text-[#82796b]">Loading your orders…</p>:orders.length===0?<div className="mt-7 border border-dashed border-[#dfd5c3] bg-[#faf7f0] px-5 py-12 text-center"><Package size={26} className="mx-auto text-[#b3924d]"/><p className="mt-3 text-sm font-semibold text-[#28231c]">Your order history is empty</p><p className="mt-1 text-xs text-[#82796b]">Your signed-in orders will appear here.</p><Link to="/shop" className="mt-5 inline-flex items-center gap-2 bg-[#28231c] px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-white">Explore fragrances</Link></div>:<ul className="mt-6 space-y-3">{orders.map(order=><li key={order.id} className="border border-[#eee7db] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-bold text-[#28231c]">{order.orderNumber}</p><p className="mt-1 text-[11px] text-[#82796b]">{formatDateNice(order.createdAt)} · {order.items.length} items</p></div><span className="bg-[#f5f1e8] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#78633b]">{order.paymentStatus==='paid'?'Paid':order.paymentStatus==='awaiting_verification'?'Verifying':order.orderStatus}</span></div><p className="mt-3 text-xs leading-5 text-[#6e665b]">{order.items.map(i=>i.quantity+' × '+i.name+' ('+i.size+')').join(', ')}</p><div className="mt-3 flex items-center justify-between border-t border-[#eee7db] pt-3"><span className="text-sm font-bold text-[#28231c]">{formatNgn(order.totalNgn)}</span>{order.paymentStatus!=='paid'&&<Link to={'/order-success?order='+encodeURIComponent(order.orderNumber)} className="text-xs font-semibold text-[#9a783b] underline">View payment</Link>}</div></li>)}</ul>}
        </section>
      </div>
    </div>
  </div>;
};
