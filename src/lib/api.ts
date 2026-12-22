export const STORE_TOKEN_KEY = 'rel_token';
export const ADMIN_TOKEN_KEY = 'rel_admin_token';
export const ORDER_TOKENS_KEY = 'rel_order_tokens_v1';

export function formatNgn(value: number | string | null | undefined): string {
  const n = Number(value || 0);
  return `₦${Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-NG')}`;
}

export function formatDateNice(value: string | undefined | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
}

export async function apiFetch<T = Record<string, unknown>>(path: string, opts: ApiFetchOptions = {}): Promise<T> {
  const { body, token, headers: customHeaders, timeoutMs = 30000, ...rest } = opts;
  const headers = new Headers(customHeaders || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  let payload: BodyInit | undefined;
  if (body !== undefined) {
    if (body instanceof FormData || typeof body === 'string' || body instanceof Blob) {
      payload = body as BodyInit;
    } else {
      headers.set('Content-Type', 'application/json');
      payload = JSON.stringify(body);
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(path, {
      ...rest,
      method: rest.method || 'GET',
      headers,
      body: payload,
      credentials: 'same-origin',
      signal: controller.signal,
    });
    const contentType = res.headers.get('content-type') || '';
    let data: unknown = null;
    if (contentType.includes('application/json')) {
      data = await res.json().catch(() => null);
    } else {
      const textBody = await res.text().catch(() => '');
      data = { error: textBody || `Unexpected server response (HTTP ${res.status}).` };
    }
    if (!res.ok) {
      const msg = (data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string')
        ? (data as { error: string }).error
        : `Request failed (HTTP ${res.status}).`;
      throw new ApiError(msg, res.status);
    }
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('The request took too long. Please check your connection and try again.', 408);
    }
    throw new ApiError('Unable to reach the server. Please check your internet connection and try again.', 0);
  } finally {
    clearTimeout(timer);
  }
}

export function readStoreToken(): string {
  try { return localStorage.getItem(STORE_TOKEN_KEY) || ''; } catch (_) { return ''; }
}

export function saveStoreToken(token: string) {
  try {
    if (token) localStorage.setItem(STORE_TOKEN_KEY, token);
    else localStorage.removeItem(STORE_TOKEN_KEY);
  } catch (_) { /* storage disabled */ }
}

export function rememberOrderToken(orderNumber: string, token: string) {
  try {
    const raw = localStorage.getItem(ORDER_TOKENS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[orderNumber] = token;
    localStorage.setItem(ORDER_TOKENS_KEY, JSON.stringify(map));
  } catch (_) { /* ignore */ }
}

export function getRememberedOrderToken(orderNumber: string): string {
  try {
    const raw = localStorage.getItem(ORDER_TOKENS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    return map[orderNumber] || '';
  } catch (_) { return ''; }
}

export function rememberPendingPayment(reference: string, orderNumber: string) {
  try {
    sessionStorage.setItem(`rel_ps_ref_${reference}`, orderNumber);
  } catch (_) { /* ignore */ }
}

export function recallPendingOrderNumber(reference: string): string {
  try {
    return sessionStorage.getItem(`rel_ps_ref_${reference}`) || '';
  } catch (_) { return ''; }
}

export function toParagraphs(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v || '').trim()).filter(Boolean);
  if (typeof value === 'string') return value.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  return [];
}
