import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { mediaUrl } from '../services/api';

export const useLang = () => { const { lang } = useParams(); return lang === 'en' ? 'en' : 'kn'; };

export const useSettings = () => useQuery({ queryKey: ['settings'], queryFn: () => api.get('/settings').then((r) => r.data.data), staleTime: 60000 });

export function useTheme() {
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch { return 'light'; } });
  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); try { localStorage.setItem('theme', theme); } catch { /* ignore */ } }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

const setMeta = (sel, attr, val) => {
  let el = document.head.querySelector(sel);
  if (!val) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('meta'); const [k, v] = sel.replace(/^meta\[|\]$/g, '').split('='); el.setAttribute(k, v.replace(/"/g, '')); document.head.appendChild(el); }
  el.setAttribute(attr, val);
};
// Client-side counterpart of the server-rendered head, keeps tags correct while navigating inside the SPA.
export function useSeo({ title, description, image, lang }) {
  useEffect(() => {
    if (title) document.title = title;
    document.documentElement.lang = lang || 'kn';
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[property="og:image"]', 'content', image ? (/^https?:/.test(mediaUrl(image)) ? mediaUrl(image) : `${window.location.origin}${mediaUrl(image)}`) : '');
  }, [title, description, image, lang]);
}

export function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => { const id = setTimeout(() => setV(value), ms); return () => clearTimeout(id); }, [value, ms]);
  return v;
}

// The lead story card leans toward the pointer and catches a highlight. Mouse only; off for touch and reduced-motion.
export function useTilt() {
  useEffect(() => {
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return undefined;
    let el = null; let frame = 0;
    const reset = () => { if (!el) return; el.classList.remove('is-tilting'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); el = null; };
    const move = (e) => {
      const card = e.target.closest && e.target.closest('.card.big');
      if (!card) { reset(); return; }
      if (el && el !== card) reset();
      el = card; cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height;
        card.classList.add('is-tilting');
        card.style.setProperty('--ry', `${((x - 0.5) * 7).toFixed(2)}deg`); card.style.setProperty('--rx', `${((0.5 - y) * 5).toFixed(2)}deg`);
        card.style.setProperty('--gx', `${(x * 100).toFixed(0)}%`); card.style.setProperty('--gy', `${(y * 100).toFixed(0)}%`);
      });
    };
    document.addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerleave', reset);
    return () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', reset); cancelAnimationFrame(frame); };
  }, []);
}

// Applies the favicon chosen in Website settings (otherwise the bundled /favicon.svg stays).
export function useFavicon() {
  const { data: s } = useSettings();
  const fav = s && s.favicon;
  useEffect(() => {
    if (!fav) return;
    const href = mediaUrl(fav);
    let link = document.querySelector('link[rel="icon"]');
    if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
    const ext = (fav.split('?')[0].split('.').pop() || '').toLowerCase();
    const types = { png: 'image/png', webp: 'image/webp', ico: 'image/x-icon', svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
    if (types[ext]) link.type = types[ext]; else link.removeAttribute('type');
    link.href = href;
  }, [fav]);
}
