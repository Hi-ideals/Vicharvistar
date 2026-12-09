import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api, { API_BASE, mediaUrl } from '../services/api';
import { useSettings, useLang } from '../hooks';
import { t } from '../utils/i18n';

const seen = new Set();

function Ad({ ad, position, active = true }) {
  const ref = useRef(null);
  const lang = useLang();
  useEffect(() => {
    const el = ref.current; if (!el || !active) return undefined;
    const device = window.matchMedia('(max-width: 640px)').matches ? 'mobile' : 'desktop';
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !seen.has(`${ad.id}`)) {
        seen.add(`${ad.id}`);
        api.post(`/advertisements/${ad.id}/impression`, null, { params: { device } }).catch(() => {});
        io.disconnect();
      }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [ad.id, active]);
  const device = typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches ? 'mobile' : 'desktop';
  const inner = ad.html_code
    ? <iframe title={ad.title} sandbox="allow-scripts allow-popups" srcDoc={ad.html_code} style={{ border: 0, width: '100%', minHeight: 100 }} />
    : (
      <picture>
        {ad.mobile_image && <source media="(max-width: 640px)" srcSet={mediaUrl(ad.mobile_image)} />}
        <img src={mediaUrl(ad.desktop_image || ad.mobile_image)} alt={ad.title} loading="lazy" />
      </picture>
    );
  return (
    <div ref={ref} className={`ad ${position}`}>
      <span className="adlabel">{t(lang, 'advertisement')}</span>
      {ad.link_url && !ad.html_code ? <a href={`${API_BASE}/api/v1/advertisements/${ad.id}/click?device=${device}`} target="_blank" rel="sponsored noopener noreferrer">{inner}</a> : inner}
    </div>
  );
}

// Several ads rotating automatically inside one box (fade). Pauses on hover/focus/hidden tab; no autoplay for reduced-motion.
function AdSlider({ list, position, seconds }) {
  const [i, setI] = useState(0); const [paused, setPaused] = useState(false); const n = list.length;
  const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (n < 2 || paused || reduced) return undefined;
    const id = setTimeout(() => setI((x) => (x + 1) % n), seconds * 1000);
    return () => clearTimeout(id);
  }, [i, paused, n, seconds, reduced]);
  useEffect(() => { const v = () => setPaused(document.hidden); document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);
  return (
    <div className="ad-slider" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} role="region" aria-roledescription="carousel" aria-label="Advertisements">
      <div className="ad-stage">
        {list.map((a, k) => <div key={a.id} className={`ad-slide ${k === i ? 'on' : ''}`} aria-hidden={k !== i} inert={k !== i ? '' : undefined}><Ad ad={a} position={position} active={k === i} /></div>)}
      </div>
    </div>
  );
}

export function parseAdDisplay(settings) { try { return JSON.parse((settings && settings.ad_display) || '{}') || {}; } catch { return {}; } }

export default function AdSlot({ position, max = 1 }) {
  const { data: settings } = useSettings();
  const { data } = useQuery({ queryKey: ['ads', position], queryFn: () => api.get('/advertisements', { params: { position } }).then((r) => r.data.data), staleTime: 120000, enabled: settings ? settings.ads_enabled === '1' : false });
  if (!data || !data.length) return null;
  const cfg = parseAdDisplay(settings)[position];
  const wrap = position === 'mobile' ? 'd-sm-none mob-only' : '';
  if (cfg && cfg.mode === 'single') return <div className={wrap}><Ad ad={data[0]} position={position} /></div>;
  if (cfg && cfg.mode === 'slider' && data.length > 1) return <div className={wrap}><AdSlider list={data} position={position} seconds={cfg.seconds || 5} /></div>;
  const list = cfg && cfg.mode === 'stack' ? data : data.slice(0, max);
  return <div className={wrap}>{list.map((a) => <Ad key={a.id} ad={a} position={position} />)}</div>;
}
