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
