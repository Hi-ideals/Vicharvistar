import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { mediaUrl } from '../services/api';
import { useDebounced, useLang, useSettings, useTheme } from '../hooks';
import { t } from '../utils/i18n';

const navHref = (n, lang) => {
  switch (n.link_type) {
    case 'home': return `/${lang}`; case 'latest': return `/${lang}/latest`;
    case 'category': return `/${lang}/category/${n.target_slug}`; case 'district': return `/${lang}/district/${n.target_slug}`;
    case 'page': return `/${lang}/page/${n.target_slug}`; default: return n.custom_url || '#';
  }
};

function Weather({ city }) {
  const { data } = useQuery({
    queryKey: ['weather', city], staleTime: 30 * 60000, retry: false,
    queryFn: async () => {
      const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`)).json();
      const p = g.results && g.results[0]; if (!p) return null;
      const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m`)).json();
      return { temp: Math.round(w.current.temperature_2m), city: p.name };
    },
  });
  return data ? <span title={data.city}>🌡 {data.city} {data.temp}°C</span> : null;
}

function PushToggle({ lang }) {
  const [state, setState] = useState('idle');
  const { data: pk } = useQuery({ queryKey: ['pushkey'], queryFn: () => api.get('/push/public-key').then((r) => r.data.key), retry: false, staleTime: Infinity });
  useEffect(() => { if ('Notification' in window && Notification.permission === 'granted' && localStorage.getItem('push_on')) setState('on'); }, []);
  if (!pk || !('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const enable = async () => {
    try {
      const perm = await Notification.requestPermission(); if (perm !== 'granted') return;
      const reg = await navigator.serviceWorker.register('/sw.js');
      const pad = '='.repeat((4 - (pk.length % 4)) % 4); const raw = atob((pk + pad).replace(/-/g, '+').replace(/_/g, '/'));
      const key = Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await api.post('/push/subscribe', { subscription: sub.toJSON() });
      localStorage.setItem('push_on', '1'); setState('on');
    } catch { setState('idle'); }
  };
  return <button className="chip" onClick={enable} disabled={state === 'on'}>🔔 {state === 'on' ? t(lang, 'notify_on') : t(lang, 'notify')}</button>;
}

function SearchBox({ lang }) {
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false);
  const nav = useNavigate(); const dq = useDebounced(q.trim(), 250); const box = useRef(null);
  const { data } = useQuery({ queryKey: ['suggest', dq, lang], queryFn: () => api.get('/news/suggest', { params: { q: dq, lang } }).then((r) => r.data.data), enabled: dq.length >= 2, staleTime: 30000 });
  useEffect(() => { const h = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const submit = (e) => { e.preventDefault(); if (q.trim()) { setOpen(false); nav(`/${lang}/search?q=${encodeURIComponent(q.trim())}`); } };
  return (
    <form className="searchbar" role="search" onSubmit={submit} ref={box}>
      <input type="search" value={q} placeholder={t(lang, 'search_ph')} aria-label={t(lang, 'search')} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
      {open && data && data.length > 0 && (
        <div className="suggest">{data.map((s) => <Link key={s.slug} to={`/${lang}/news/${s.slug}`} onClick={() => setOpen(false)}>{s.title}</Link>)}</div>
      )}
    </form>
  );
}

export function Header() {
  const lang = useLang(); const loc = useLocation(); const { data: s } = useSettings();
  const [theme, toggleTheme] = useTheme();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(id); }, []);
  const { data: nav } = useQuery({ queryKey: ['nav'], queryFn: () => api.get('/navigation').then((r) => r.data.data), staleTime: 300000 });
  const other = lang === 'kn' ? 'en' : 'kn';
  const switchTo = loc.pathname.replace(/^\/(kn|en)/, `/${other}`) + loc.search;
  const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000);
  const dateStr = new Intl.DateTimeFormat(lang === 'kn' ? 'kn-IN' : 'en-IN', { dateStyle: 'long' }).format(ist);
  const name = s ? s[`site_name_${lang}`] : ''; const tag = s ? s[`tagline_${lang}`] : '';
  const socials = s ? [['facebook_url', 'f'], ['x_url', 'X'], ['youtube_url', '▶'], ['instagram_url', 'in'], ['whatsapp_url', 'W']].filter(([k]) => s[k]) : [];
  return (
    <header>
      <a className="skip" href="#main">Skip to content</a>
      <div className="topbar"><div className="wrap">
        <div className="left"><span>{t(lang, 'day')[ist.getDay()]}, {dateStr}</span>{s && s.show_weather === '1' && <Weather city={s.weather_city || 'Bidar'} />}</div>
        <div className="right">
          <PushToggle lang={lang} />
          <div className="social">{socials.map(([k, l]) => <a key={k} href={s[k]} target="_blank" rel="noopener noreferrer" aria-label={k.replace('_url', '')}>{l}</a>)}</div>
          {s && s.epaper_url && <a className="chip" href={s.epaper_url} target="_blank" rel="noopener noreferrer">📰 {t(lang, 'epaper')}</a>}
          <Link className="chip" to={switchTo} hrefLang={other} aria-label={t(lang, 'language')}>{lang === 'kn' ? 'English' : 'ಕನ್ನಡ'}</Link>
          <button className="chip" onClick={toggleTheme} aria-pressed={theme === 'dark'} title={t(lang, 'dark')}>{theme === 'dark' ? '☀' : '☾'}</button>
          {s && s.show_login_button === '1' && <a className="chip" href="/admin/login">{t(lang, 'login')}</a>}
        </div>
      </div></div>
      <div className="masthead"><div className="wrap">
        <div className="mast-side datebox" />
        <Link to={`/${lang}`} className="brand" aria-label={name}>
          {s && s.logo && <img src={mediaUrl(s.logo)} alt="" />}
          <span><span className="name">{name}</span>{tag && <span className="tag">{tag}</span>}</span>
        </Link>
        <div className="mast-side end"><SearchBox lang={lang} /></div>
      </div></div>
      <nav className="mainnav" aria-label="Main"><div className="wrap"><div className="navlist">
        {(nav || []).map((n) => {
          const h = navHref(n, lang); const label = lang === 'kn' ? n.label_kn : n.label_en;
          return /^https?:/.test(h) ? <a key={n.id} href={h} target="_blank" rel="noopener noreferrer">{label}</a> : <NavLink key={n.id} to={h} end={n.link_type === 'home'}>{label}</NavLink>;
        })}
      </div></div></nav>
    </header>
  );
}

export function Ticker() {
  const lang = useLang(); const { data: s } = useSettings();
  const { data } = useQuery({ queryKey: ['ticker', lang], queryFn: () => api.get('/news/ticker', { params: { lang } }).then((r) => r.data.data), refetchInterval: 60000, enabled: !!s && s.ticker_enabled === '1' });
  if (!s || s.ticker_enabled !== '1' || !data || !data.length) return null;
  const dur = Math.max(25, data.reduce((a, i) => a + i.title.length, 0) * 0.28);
  return (
    <div className="ticker" role="marquee" aria-label={t(lang, 'breaking')}><div className="wrap">
      <div className="label">{t(lang, 'breaking')}</div>
      <div className="track"><div className="move" style={{ '--dur': `${dur}s` }}>
        {data.map((i) => (i.slug ? <Link key={i.id} to={`/${lang}/news/${i.slug}`}>{i.title}</Link> : i.url ? <a key={i.id} href={i.url}>{i.title}</a> : <span key={i.id} style={{ padding: '0 26px' }}>{i.title}</span>))}
      </div></div>
    </div></div>
  );
}

export function Newsletter({ lang, dark }) {
  const [email, setEmail] = useState(''); const [state, setState] = useState('idle'); const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setState('busy'); setErr('');
    try { await api.post('/newsletter', { email, lang }); setState('ok'); setEmail(''); } catch (x) { setState('idle'); setErr(x.response?.data?.details?.email || x.response?.data?.error || t(lang, 'error')); }
  };
  return (
    <form onSubmit={submit} className={dark ? '' : 'form'}>
      <p style={{ margin: '0 0 8px', fontSize: '.9rem' }}>{t(lang, 'newsletter_text')}</p>
      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t(lang, 'email')} aria-label={t(lang, 'email')} />
      <button className="btn-red" disabled={state === 'busy'}>{t(lang, 'subscribe')}</button>
      {state === 'ok' && <p role="status" style={{ color: '#4ade80', fontSize: '.85rem' }}>{t(lang, 'subscribed')}</p>}
      {err && <p role="alert" style={{ color: '#ff8a98', fontSize: '.85rem' }}>{err}</p>}
    </form>
  );
}

export function Footer() {
  const lang = useLang(); const { data: s } = useSettings();
  const { data: pages } = useQuery({ queryKey: ['pages', lang], queryFn: () => api.get('/pages', { params: { lang } }).then((r) => r.data.data), staleTime: 300000 });
  const { data: cats } = useQuery({ queryKey: ['categories'], queryFn: () => api.get('/categories').then((r) => r.data.data), staleTime: 300000 });
  if (!s) return null;
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="cols">
          <div><h4>{s[`site_name_${lang}`]}</h4><p style={{ fontSize: '.9rem' }}>{s[`footer_text_${lang}`] || s[`tagline_${lang}`]}</p>
            <p style={{ fontSize: '.85rem' }}>
              {s.contact_address && <>{s.contact_address}<br /></>}{s.contact_phone && <>☎ {s.contact_phone}<br /></>}{s.contact_email && <a href={`mailto:${s.contact_email}`}>✉ {s.contact_email}</a>}
            </p></div>
          <div><h4>{t(lang, 'quick_links')}</h4><ul>{(pages || []).map((p) => <li key={p.slug}><Link to={`/${lang}/page/${p.slug}`}>{p.title}</Link></li>)}
            <li><a href={`/rss/${lang}.xml`}>{t(lang, 'rss')}</a></li><li><a href="/sitemap.xml">Sitemap</a></li></ul></div>
          <div><h4>{t(lang, 'category')}</h4><ul>{(cats || []).filter((c) => !c.parent_id).slice(0, 8).map((c) => <li key={c.id}><Link to={`/${lang}/category/${c.slug}`}>{c[`name_${lang}`]}</Link></li>)}</ul></div>
          <div><h4>{t(lang, 'newsletter')}</h4><Newsletter lang={lang} dark /></div>
        </div>
        <div className="copy">© {new Date().getFullYear()} {s[`site_name_${lang}`]}. {t(lang, 'copyright')}.</div>
      </div>
    </footer>
  );
}
