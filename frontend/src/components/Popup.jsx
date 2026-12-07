import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { mediaUrl } from '../services/api';
import { useLang } from '../hooks';

const shownThisLoad = new Set();
const safe = (fn, d) => { try { return fn(); } catch { return d; } };

// Has this visitor already seen this popup (according to its "how often" rule)?
function alreadySeen(p) {
  const key = `popup_${p.id}_${p.version}`;
  if (p.frequency === 'always') return shownThisLoad.has(key);
  if (p.frequency === 'session') return safe(() => sessionStorage.getItem(key) === '1', false);
  if (p.frequency === 'daily') { const t = Number(safe(() => localStorage.getItem(key), 0)); return t && Date.now() - t < 24 * 3600 * 1000; }
  return safe(() => localStorage.getItem(key) === '1', false); // once
}
function markSeen(p) {
  const key = `popup_${p.id}_${p.version}`;
  shownThisLoad.add(key);
  if (p.frequency === 'session') safe(() => sessionStorage.setItem(key, '1'));
  else if (p.frequency === 'daily') safe(() => localStorage.setItem(key, String(Date.now())));
  else if (p.frequency === 'once') safe(() => localStorage.setItem(key, '1'));
}

const clamp = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const ytId = (u) => ((String(u || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/) || [])[1]) || (/^[\w-]{11}$/.test(String(u || '').trim()) ? String(u).trim() : null);
const pickLang = (p, f, lang) => p[`${f}_${lang}`] || p[`${f}_${lang === 'kn' ? 'en' : 'kn'}`] || '';

/** Event / announcement popup managed from Admin → Popups. */
export default function Popup() {
  const lang = useLang(); const loc = useLocation();
  const isHome = /^\/(kn|en)\/?$/.test(loc.pathname) || loc.pathname === '/';
  const { data } = useQuery({ queryKey: ['popup', isHome ? 'home' : 'other'], queryFn: () => api.get('/popups', { params: { page: isHome ? 'home' : 'other' } }).then((r) => r.data.data), staleTime: 60000 });
  const popup = data && data[0];
  const [open, setOpen] = useState(null); const closeBtn = useRef(null);

  useEffect(() => {
    setOpen(null);
    if (!popup || alreadySeen(popup)) return undefined;
    const id = setTimeout(() => { if (!alreadySeen(popup)) { markSeen(popup); setOpen(popup); } }, Math.max(0, Number(popup.delay_seconds) || 0) * 1000);
    return () => clearTimeout(id);
  }, [popup && popup.id, popup && popup.version, loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const esc = (e) => { if (e.key === 'Escape') setOpen(null); };
    document.addEventListener('keydown', esc); closeBtn.current && closeBtn.current.focus();
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', esc); };
  }, [open]);

  if (!open) return null;
  const heading = pickLang(open, 'heading', lang); const body = pickLang(open, 'body', lang); const label = pickLang(open, 'button_label', lang);
  const yt = open.media_type === 'youtube' ? ytId(open.youtube_url) : null;
  const vid = open.media_type === 'video' && open.video_url ? open.video_url : null;
  const cardW = clamp(open.popup_width, 0, 1200, 520);
  const imgH = clamp(open.image_height, 0, 900, 0);
  const url = open.button_url; const external = /^https?:/i.test(url || '');
  const btn = url && label ? (external
    ? <a className="pu-btn" href={url} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(null)}>{label}</a>
    : <Link className="pu-btn" to={url} onClick={() => setOpen(null)}>{label}</Link>) : null;
  return (
    <div className="pu-back" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(null); }}>
      <div className="pu-card" style={cardW > 0 ? { width: `min(${Math.max(240, cardW)}px, 100%)` } : (yt || vid) ? { width: 'min(720px, 100%)' } : { width: 'fit-content', minWidth: 'min(320px, 100%)', maxWidth: 'min(900px, 100%)' }} role="dialog" aria-modal="true" aria-label={heading || 'Announcement'}>
        <button type="button" className="pu-x" ref={closeBtn} onClick={() => setOpen(null)} aria-label="Close">✕</button>
        {yt && <div className="pu-video"><iframe referrerPolicy="strict-origin-when-cross-origin" title={heading || 'Video'} src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&mute=1&rel=0`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /></div>}
        {vid && <div className="pu-video"><video controls autoPlay muted playsInline preload="metadata" poster={open.image ? mediaUrl(open.image) : undefined} src={mediaUrl(vid)} /></div>}
        {!yt && !vid && open.image && <div className={`pu-img ${imgH ? 'fixed' : ''}`} style={imgH ? { height: `min(${imgH}px, 62vh)` } : undefined}><img src={mediaUrl(open.image)} alt={heading || ''} style={imgH ? { objectFit: open.image_fit === 'contain' ? 'contain' : 'cover' } : undefined} /></div>}
        {(heading || body || btn) && (
          <div className="pu-text">
            {heading && <h2>{heading}</h2>}
            {body && <p>{body}</p>}
            {btn}
          </div>
        )}
      </div>
    </div>
  );
}
