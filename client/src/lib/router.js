import { useEffect, useState } from 'react';

function parseHash(hash) {
  const raw = String(hash || '').replace(/^#/, '');
  const [pathPart, queryString = ''] = raw.split('?');
  const path = pathPart || '/';
  const query = new URLSearchParams(queryString);
  const parts = path.split('/').filter(Boolean);

  if (!parts.length) return { view: 'home' };
  if (parts[0] === 'watch' && parts[1]) {
    const startAt = Number(query.get('t'));
    return { view: 'watch', id: parts[1], startAt: Number.isFinite(startAt) && startAt >= 0 && startAt <= 86400 ? Math.floor(startAt) : 0 };
  }
  if (parts[0] === 'today') return { view: 'today' };
  if (parts[0] === 'library') return { view: 'library' };
  if (parts[0] === 'history') return { view: 'history' };
  if (parts[0] === 'liked') return { view: 'liked' };
  if (parts[0] === 'playlists') return { view: 'playlists' };
  if (parts[0] === 'playlist' && parts[1]) return { view: 'playlist', id: parts[1] };
  if (parts[0] === 'about') return { view: 'about' };
  if (parts[0] === 'login') return { view: 'login' };
  if (parts[0] === 'sections' && !parts[1]) return { view: 'sections' };
  if (parts[0] === 'sections' && parts[1] === 'new') return { view: 'section-builder', id: null };
  if (parts[0] === 'sections' && parts[1] && parts[2] === 'edit') return { view: 'section-builder', id: parts[1] };
  if (parts[0] === 'sections' && parts[1]) return { view: 'section-feed', id: parts[1] };
  return { view: 'home' };
}

export function useHashRoute() {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));

  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return route;
}

export function navigate(path) {
  const next = path.startsWith('#') ? path : `#${path}`;
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = next;
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function goBack() {
  if (window.history.length > 1) window.history.back();
  else navigate('/');
}
