import React, { useCallback, useEffect, useState } from 'react';

type RouterListener = () => void;
const listeners = new Set<RouterListener>();
const NAV_EVENT = 'rel:navigate';

function emitNavigation() {
  listeners.forEach((fn) => fn());
  window.dispatchEvent(new Event(NAV_EVENT));
}

export function navigate(to: string, opts?: { replace?: boolean }) {
  if (!to) return;
  if (/^https?:\/\//i.test(to)) {
    window.location.assign(to);
    return;
  }
  if (opts?.replace) {
    window.history.replaceState({}, '', to);
  } else {
    window.history.pushState({}, '', to);
  }
  emitNavigation();
}

export interface RouteLocation {
  pathname: string;
  search: string;
  hash: string;
  key: string;
}

export function useRouteLocation(): RouteLocation {
  const read = (): RouteLocation => ({
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
    key: `${window.location.pathname}${window.location.search}`,
  });
  const [loc, setLoc] = useState<RouteLocation>(read);

  useEffect(() => {
    const update = () => setLoc(read());
    listeners.add(update);
    window.addEventListener('popstate', update);
    return () => {
      listeners.delete(update);
      window.removeEventListener('popstate', update);
    };
  }, []);

  return loc;
}

export function useQueryParams(): URLSearchParams {
  const loc = useRouteLocation();
  return React.useMemo(() => new URLSearchParams(loc.search), [loc.search]);
}

export interface LinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string;
  replace?: boolean;
}

export function Link({ to, replace, onClick, children, ...rest }: LinkProps) {
  const handleClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onClick) onClick(e);
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!to || to.startsWith('http') || to.startsWith('mailto:') || to.startsWith('tel:') || to.startsWith('#')) return;
    if (rest.target === '_blank') return;
    e.preventDefault();
    navigate(to, { replace });
  }, [to, replace, onClick, rest.target]);

  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}

export function Redirect({ to }: { to: string }) {
  useEffect(() => {
    navigate(to, { replace: true });
  }, [to]);
  return null;
}

export function waLink(phoneDigits: string, message?: string): string {
  const clean = String(phoneDigits || '').replace(/\D/g, '');
  if (!clean) return '/contact';
  return `https://wa.me/${clean}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}
