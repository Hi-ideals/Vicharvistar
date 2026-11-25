import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import api, { API_BASE, mediaUrl } from '../services/api';
import { useSettings, useLang } from '../hooks';
import { t } from '../utils/i18n';

const seen = new Set();

function Ad({ ad, position }) {
  const ref = useRef(null);
  const lang = useLang();
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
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
  }, [ad.id]);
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

export default function AdSlot({ position, max = 1 }) {
  const { data: settings } = useSettings();
  const { data } = useQuery({ queryKey: ['ads', position], queryFn: () => api.get('/advertisements', { params: { position } }).then((r) => r.data.data), staleTime: 120000, enabled: settings ? settings.ads_enabled === '1' : false });
  if (!data || !data.length) return null;
  const list = data.slice(0, max);
  return <div className={position === 'mobile' ? 'd-sm-none mob-only' : ''}>{list.map((a) => <Ad key={a.id} ad={a} position={position} />)}</div>;
}
