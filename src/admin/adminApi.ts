import { ADMIN_TOKEN_KEY, ApiError } from '../lib/api';

export { ApiError };

export function getAdminToken(): string {
  try { return localStorage.getItem(ADMIN_TOKEN_KEY) || ''; } catch (_) { return ''; }
}

export function setAdminToken(token: string) {
  try {
    if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
    else localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch (_) { /* ignore */ }
}

export async function adminFetch<T = Record<string, unknown>>(path: string, opts: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const token = getAdminToken();
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const init: RequestInit = {
    method: opts.method || 'GET',
    headers,
    credentials: 'same-origin',
  };
  if (opts.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    init.body = JSON.stringify(opts.body);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs || 60000);
  init.signal = controller.signal;

  try {
    const res = await fetch(path, init);
    const ct = res.headers.get('content-type') || '';
    const data: unknown = ct.includes('application/json')
      ? await res.json().catch(() => ({}))
      : { error: (await res.text().catch(() => '')) || `Request failed (HTTP ${res.status}).` };
    if (!res.ok) {
      const msg = data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (HTTP ${res.status}).`;
      throw new ApiError(msg, res.status);
    }
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') throw new ApiError('The request timed out. Please try again.', 408);
    throw new ApiError('Could not reach the server. Please check your connection and try again.', 0);
  } finally {
    clearTimeout(timer);
  }
}

// Loads protected receipt images or printable invoices with admin Authorization header and returns an object URL.
export async function fetchAuthedObjectUrl(path: string): Promise<{ url: string; mimeType: string }> {
  const token = getAdminToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { headers, credentials: 'same-origin' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: 'Could not load file.' }));
    throw new ApiError((data && (data as { error?: string }).error) || `Could not load (${res.status}).`, res.status);
  }
  const mimeType = res.headers.get('content-type') || 'application/octet-stream';
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  return { url, mimeType };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

export const money = (n: number) => `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`;

export function dateShort(v: string | undefined) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function dateTime(v: string | undefined) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
