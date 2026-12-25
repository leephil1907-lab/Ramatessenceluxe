import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Eye, EyeOff, KeyRound, Mail, MapPin, ShieldCheck, UserRound } from 'lucide-react';
import type { User } from '../lib/types';
import { apiFetch } from '../lib/api';
import { Link, navigate } from '../lib/router';
import { usePageMeta, useStore } from '../lib/store';

type Mode = 'login' | 'signup' | 'forgot';
const field = 'mt-2.5 block min-h-12 w-full rounded-sm border border-[#e7dfd0] bg-white px-4 py-3 text-sm text-[#28231c] outline-none transition placeholder:text-[#aaa092] hover:border-[#c6ad78] focus:border-[#b3924d] focus:ring-2 focus:ring-[#b3924d]/15';
const label = 'block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#51483b]';

export const AuthExperience: React.FC<{ returnTo?: string }> = ({ returnTo }) => {
  const { setSession, toast } = useStore();
  const [mode, setMode] = useState<Mode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', address: '', addressLine2: '', city: '', state: '', postalCode: '', country: 'Nigeria' });
  usePageMeta(mode === 'login' ? 'Sign In — Ramat Essence Luxe' : mode === 'signup' ? 'Create Account — Ramat Essence Luxe' : 'Reset Password — Ramat Essence Luxe');

  const strength = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    return score;
  }, [password]);

  const changeMode = (next: Mode) => { setMode(next); setError(''); setNotice(''); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setNotice('');
    if (mode === 'signup' && password !== confirmPassword) { setError('Your passwords do not match.'); return; }
    if (mode === 'signup' && password.length < 8) { setError('Use at least 8 characters for your password.'); return; }
    setBusy(true);
    try {
      if (mode === 'forgot') {
        const result = await apiFetch<{ message: string }>('/api/auth/forgot-password', { method: 'POST', body: { email: form.email } });
        setNotice(result.message);
      } else if (mode === 'login') {
        const result = await apiFetch<{ user: User; access_token: string }>('/api/auth/login', { method: 'POST', body: { email: form.email.trim(), password } });
        setSession(result.access_token, result.user);
        toast('Signed in successfully.', 'success');
        navigate(returnTo || '/account', { replace: true });
      } else {
        const result = await apiFetch<{ user: User; access_token: string }>('/api/auth/register', {
          method: 'POST',
          body: { ...form, email: form.email.trim(), password },
        });
        setSession(result.access_token, result.user);
        toast('Your Ramat Essence Luxe account is ready.', 'success');
        navigate(returnTo || '/account', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not complete your request. Please try again.');
    } finally { setBusy(false); }
  };

  return (
    <div className="relative overflow-hidden bg-[#f5f1e8] px-4 py-8 sm:px-6 sm:py-14 lg:py-20">
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-[#d9c69c]/20 blur-3xl" />
      <div className="relative mx-auto grid max-w-6xl overflow-hidden border border-[#e4dac7] bg-[#fffdf8] shadow-[0_28px_90px_rgba(44,35,20,.10)] lg:min-h-[700px] lg:grid-cols-[.88fr_1.12fr]">
        <aside className="relative hidden min-h-full flex-col justify-between overflow-hidden bg-[#211d17] p-10 text-white lg:flex xl:p-14">
          <div className="absolute inset-0 opacity-25" style={{ backgroundImage: 'radial-gradient(circle at 20% 15%, #c8a86a 0, transparent 34%), linear-gradient(145deg, transparent 25%, #8c7146 100%)' }} />
          <div className="relative">
            <img src="/assets/brand/medallion.png" alt="Ramat Essence Luxe" className="h-16 w-16 object-contain" />
            <p className="mt-8 text-[10px] font-semibold uppercase tracking-[.32em] text-[#d9bd83]">Ramat Essence Luxe</p>
            <h2 className="mt-5 max-w-sm font-editorial text-5xl font-semibold leading-[1.08]">A signature scent. A personal ritual.</h2>
            <p className="mt-5 max-w-sm text-sm leading-7 text-white/65">Keep your favourite fragrances close, manage your orders and make every delivery feel effortless.</p>
          </div>
          <div className="relative border-t border-white/15 pt-6">
            <div className="flex items-center gap-3 text-xs text-white/75"><ShieldCheck size={17} className="text-[#d9bd83]" /> A secure account experience</div>
            <p className="mt-3 text-[10px] uppercase tracking-[.18em] text-white/40">Smell Like Luxury. Feel Like Royalty.</p>
          </div>
        </aside>

        <section className="px-5 py-8 sm:px-10 sm:py-11 lg:px-14 lg:py-14">
          <div className="mx-auto max-w-[510px]">
            <div className="flex items-center justify-between gap-4">
              <Link to="/" className="font-editorial text-lg font-semibold tracking-wide text-[#28231c]">RAMAT <span className="text-[#b3924d]">ESSENCE LUXE</span></Link>
              <Link to="/shop" className="text-[11px] font-semibold text-[#817666] hover:text-[#a27d35]">Continue shopping</Link>
            </div>
            <div className="mt-9 sm:mt-12">
              <p className="text-[10px] font-bold uppercase tracking-[.25em] text-[#b3924d]">{mode === 'login' ? 'Your account' : mode === 'signup' ? 'Join the experience' : 'Account recovery'}</p>
              <h1 className="mt-3 font-editorial text-4xl font-semibold leading-tight text-[#28231c] sm:text-[46px]">{mode === 'login' ? 'Welcome back.' : mode === 'signup' ? 'Create your account.' : 'Reset your password.'}</h1>
              <p className="mt-3 max-w-md text-sm leading-6 text-[#82796b]">{mode === 'login' ? 'Sign in to review your orders and keep your delivery details ready.' : mode === 'signup' ? 'A few details now make future orders faster and easier.' : 'Enter the email address associated with your account.'}</p>
            </div>

            {mode !== 'forgot' && (
              <div className="mt-7 grid grid-cols-2 border-b border-[#e8dfce]">
                <button type="button" onClick={() => changeMode('login')} className={`relative py-3 text-xs font-bold uppercase tracking-[.16em] transition ${mode === 'login' ? 'text-[#28231c]' : 'text-[#a49a89]'}`}>
                  Sign in{mode === 'login' && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#b3924d]" />}
                </button>
                <button type="button" onClick={() => changeMode('signup')} className={`relative py-3 text-xs font-bold uppercase tracking-[.16em] transition ${mode === 'signup' ? 'text-[#28231c]' : 'text-[#a49a89]'}`}>
                  Create account{mode === 'signup' && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#b3924d]" />}
                </button>
              </div>
            )}

            <form onSubmit={submit} className="mt-7 space-y-5">
              {mode === 'signup' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={label}>Full name *<span className="relative block"><UserRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a99a7e]" /><input required autoComplete="name" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} className={field + ' pl-10'} placeholder="Your full name" /></span></label>
                    <label className={label}>Phone number<span className="block"><input type="tel" autoComplete="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className={field} placeholder="+234 800 000 0000" /></span></label>
                  </div>
                </>
              )}
              <section aria-label="Email address" className="rounded-sm border border-[#e9e0d0] bg-[#faf7f0] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.18em] text-[#9a783b]"><Mail size={15} /> Email details</div>
                <label className={label + ' mt-4'}>Email address *<span className="relative block"><Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a99a7e]" /><input required type="email" autoComplete="email" inputMode="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className={field + ' pl-10'} placeholder="name@example.com" /></span></label>
                <p className="mt-2 text-[11px] leading-5 text-[#8a8173]">Order confirmations and account updates will be sent to this address.</p>
              </section>

              {mode === 'signup' && (
                <section className="rounded-sm border border-[#e9e0d0] p-4 sm:p-5">
                  <div className="flex items-center gap-2"><MapPin size={15} className="text-[#a27d35]" /><h2 className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9a783b]">Billing address <span className="font-medium tracking-normal text-[#a49a89]">(optional)</span></h2></div>
                  <p className="mt-2 text-[11px] leading-5 text-[#8a8173]">Add your address now or save it later in your account. You can still use a different delivery address at checkout.</p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label className={label + ' sm:col-span-2'}>Street address<input autoComplete="address-line1" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className={field} placeholder="House number and street name" /></label>
                    <label className={label + ' sm:col-span-2'}>Apartment, suite, unit<input autoComplete="address-line2" value={form.addressLine2} onChange={e => setForm({ ...form, addressLine2: e.target.value })} className={field} placeholder="Apartment, floor or unit (optional)" /></label>
                    <label className={label}>City / town<input autoComplete="address-level2" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} className={field} placeholder="City" /></label>
                    <label className={label}>State / region<input autoComplete="address-level1" value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} className={field} placeholder="State" /></label>
                    <label className={label}>Postal code<input autoComplete="postal-code" value={form.postalCode} onChange={e => setForm({ ...form, postalCode: e.target.value })} className={field} placeholder="Postal code" /></label>
                    <label className={label}>Country<input autoComplete="country-name" value={form.country} onChange={e => setForm({ ...form, country: e.target.value })} className={field} placeholder="Country" /></label>
                  </div>
                </section>
              )}

              {mode !== 'forgot' && (
                <div>
                  <label className={label}>Password *<span className="relative block"><KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a99a7e]" /><input required minLength={mode === 'signup' ? 8 : 1} type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} className={field + ' pl-10 pr-12'} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} /><button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8f8575]"><Eye size={16} /></button></span></label>
                  {mode === 'signup' && password && <div className="mt-2"><div className="flex gap-1">{[0,1,2,3].map(n => <span key={n} className={`h-1 flex-1 rounded-full ${strength > n ? 'bg-[#b3924d]' : 'bg-[#e9e1d3]'}`} />)}</div><p className="mt-1 text-[10px] text-[#8a8173]">{strength < 2 ? 'Use a longer, less predictable password.' : strength < 4 ? 'Good start — add numbers or symbols for extra strength.' : 'Strong password.'}</p></div>}
                </div>
              )}
              {mode === 'signup' && (
                <label className={label}>Confirm password<span className="relative block"><input required minLength={8} type={showConfirm ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className={field + ' pr-12'} placeholder="Enter your password again" /><button type="button" onClick={() => setShowConfirm(v => !v)} aria-label={showConfirm ? 'Hide confirmation' : 'Show confirmation'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8f8575]"><EyeOff size={16} /></button></span></label>
              )}

              {error && <p role="alert" className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-xs leading-5 text-red-800">{error}</p>}
              {notice && <p role="status" className="rounded-sm border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs leading-5 text-emerald-900">{notice}</p>}
              <button type="submit" disabled={busy} className="group flex min-h-14 w-full items-center justify-center gap-3 bg-[#28231c] px-5 text-xs font-bold uppercase tracking-[.18em] text-white transition hover:bg-[#9a783b] disabled:cursor-wait disabled:opacity-60">
                {busy ? 'Please wait…' : mode === 'login' ? 'Sign in securely' : mode === 'signup' ? 'Create my account' : 'Send reset link'}
                {!busy && <ArrowRight size={16} className="transition group-hover:translate-x-1" />}
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs">
              {mode === 'forgot' ? <button onClick={() => changeMode('login')} className="font-semibold text-[#9a783b] hover:underline">Back to sign in</button> : <button onClick={() => changeMode('forgot')} className="font-semibold text-[#9a783b] hover:underline">Forgot password?</button>}
              <span className="text-[#948a7b]">Secure account access <ShieldCheck size={13} className="ml-1 inline" /></span>
            </div>
            <p className="mt-7 border-t border-[#eee7db] pt-5 text-center text-xs leading-5 text-[#8b8172]">You can also <Link to="/shop" className="font-semibold text-[#28231c] underline underline-offset-2">shop as a guest</Link> without creating an account.</p>
          </div>
        </section>
      </div>
    </div>
  );
};
