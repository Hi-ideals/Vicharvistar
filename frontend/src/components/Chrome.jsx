import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { mediaUrl } from '../services/api';
import { useDebounced, useLang, useSettings, useTheme } from '../hooks';
import SocialIcon from './SocialIcon';
import { t } from '../utils/i18n';

const navHref = (n, lang) => {
  switch (n.link_type) {
    case 'home': return `/${lang}`; case 'latest': return `/${lang}/latest`;
    case 'category': return `/${lang}/category/${n.target_slug}`; case 'district': return `/${lang}/district/${n.target_slug}`;
    case 'page': return `/${lang}/page/${n.target_slug}`; default: return n.custom_url || '#';
  }
};

const isExt = (h) => /^https?:/.test(h);
const NavLeaf = ({ n, lang, onClick }) => {
  const h = navHref(n, lang); const label = lang === 'kn' ? n.label_kn : n.label_en;
  return isExt(h) ? <a href={h} target="_blank" rel="noopener noreferrer" onClick={onClick}>{label}</a> : <NavLink to={h} end={n.link_type === 'home'} onClick={onClick}>{label}</NavLink>;
};

// A main-menu entry with a dropdown. Opens on hover (mouse devices) or tap/Enter; closes on Escape, outside click, scroll or navigation.
function NavGroup({ n, lang }) {
  const loc = useLocation(); const [open, setOpen] = useState(false); const [pos, setPos] = useState({ top: 0, left: 0 });
  const wrap = useRef(null); const btn = useRef(null);
  const label = lang === 'kn' ? n.label_kn : n.label_en; const own = navHref(n, lang); const hasOwn = own !== '#' && !!(n.link_type !== 'custom' || n.custom_url);
  const childActive = n.children.some((c) => navHref(c, lang) === loc.pathname);
  const show = () => {
    const r = btn.current.getBoundingClientRect(); const w = Math.min(n.children.length > 10 ? 560 : 240, window.innerWidth - 16);
    setPos({ top: r.bottom, left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), width: w }); setOpen(true);
  };
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const out = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') { setOpen(false); btn.current && btn.current.focus(); } };
    const close = () => setOpen(false);
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc); window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc); window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [open]);
  const hover = () => window.matchMedia && window.matchMedia('(hover: hover)').matches;
  return (
    <div className={`navgroup${open ? ' open' : ''}${childActive ? ' has-active' : ''}`} ref={wrap} onMouseEnter={() => hover() && show()} onMouseLeave={() => hover() && setOpen(false)}>
      {hasOwn && <NavLink to={own} className="navgroup-link">{label}</NavLink>}
      <button type="button" ref={btn} className="navgroup-btn" aria-haspopup="true" aria-expanded={open} aria-label={hasOwn ? `${label} ▾` : undefined} onClick={() => (open ? setOpen(false) : show())}>
        {!hasOwn && <span>{label}</span>}<span className="caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className={`submenu${n.children.length > 10 ? ' wide' : ''}`} style={{ top: pos.top, left: pos.left, width: pos.width }} role="menu">
          {n.children.map((c) => <NavLeaf key={c.id} n={c} lang={lang} onClick={() => setOpen(false)} />)}
        </div>
      )}
    </div>
  );
}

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

// Mobile slide-down menu: top-level links plus expandable groups (sub-menus).
function MobileMenu({ nav, lang, onClose }) {
  const [openId, setOpenId] = useState(null);
  return (
    <div className="mnav" id="mobile-menu">
      {(nav || []).map((n) => (n.children && n.children.length ? (
        <div key={n.id} className={`mgroup${openId === n.id ? ' open' : ''}`}>
          <button type="button" className="mgroup-btn" aria-expanded={openId === n.id} onClick={() => setOpenId(openId === n.id ? null : n.id)}>
            <span>{lang === 'kn' ? n.label_kn : n.label_en}</span><span className="caret" aria-hidden="true">▾</span>
          </button>
          {openId === n.id && (
            <div className="msub">
              {navHref(n, lang) !== '#' && (n.link_type !== 'custom' || n.custom_url) && <NavLeaf n={{ ...n, label_kn: `${n.label_kn} – ${lang === 'kn' ? 'ಎಲ್ಲಾ' : ''}`.replace(/ – $/, ''), label_en: `${n.label_en} – All` }} lang={lang} onClick={onClose} />}
              {n.children.map((c) => <NavLeaf key={c.id} n={c} lang={lang} onClick={onClose} />)}
            </div>
          )}
        </div>
      ) : <div key={n.id} className="mleaf"><NavLeaf n={n} lang={lang} onClick={onClose} /></div>))}
    </div>
  );
}

export function Header() {
  const lang = useLang(); const loc = useLocation(); const { data: s } = useSettings();
  const [theme, toggleTheme] = useTheme();
  const [now, setNow] = useState(new Date());
  const [mOpen, setMOpen] = useState(false);
  useEffect(() => { setMOpen(false); }, [loc.pathname]);
  useEffect(() => {
    if (!mOpen) return undefined;
    const esc = (e) => { if (e.key === 'Escape') setMOpen(false); };
    const wide = () => { if (window.innerWidth > 768) setMOpen(false); };
    document.addEventListener('keydown', esc); window.addEventListener('resize', wide);
    return () => { document.removeEventListener('keydown', esc); window.removeEventListener('resize', wide); };
  }, [mOpen]);
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(id); }, []);
  const { data: nav } = useQuery({ queryKey: ['nav'], queryFn: () => api.get('/navigation').then((r) => r.data.data), staleTime: 300000 });
  const other = lang === 'kn' ? 'en' : 'kn';
  const switchTo = loc.pathname.replace(/^\/(kn|en)/, `/${other}`) + loc.search;
  const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000);
  const dateStr = new Intl.DateTimeFormat(lang === 'kn' ? 'kn-IN' : 'en-IN', { dateStyle: 'long' }).format(ist);
  const name = s ? s[`site_name_${lang}`] : ''; const tag = s ? s[`tagline_${lang}`] : '';
  // Image and text logo are independent switches; if the image is off or missing the text always shows so the header is never empty.
  const showImg = !!(s && s.logo && s.show_logo_image !== '0'); const showText = !showImg || !s || s.show_logo_text !== '0';
  const socials = s ? [['facebook_url', 'facebook'], ['x_url', 'x'], ['youtube_url', 'youtube'], ['instagram_url', 'instagram'], ['whatsapp_url', 'whatsapp']].filter(([k]) => s[k]) : [];
  return (
    <header>
      <a className="skip" href="#main">Skip to content</a>
      <div className="topbar"><div className="wrap">
        <div className="left"><span className="tb-date"><span className="tb-day">{t(lang, 'day')[ist.getDay()]}, </span>{dateStr}</span>{s && s.show_weather === '1' && <span className="tb-weather"><Weather city={s.weather_city || 'Bidar'} /></span>}</div>
        <div className="right">
          <PushToggle lang={lang} />
          <div className="social">{socials.map(([k, l]) => <a key={k} className={`sb sb-${l}`} href={s[k]} target="_blank" rel="noopener noreferrer" aria-label={k.replace('_url', '')} title={l}><SocialIcon name={l} size={15} /></a>)}</div>
          {s && s.epaper_url && <a className="chip" href={s.epaper_url} target="_blank" rel="noopener noreferrer">📰 {t(lang, 'epaper')}</a>}
          <Link className="chip" to={switchTo} hrefLang={other} aria-label={t(lang, 'language')}>{lang === 'kn' ? 'English' : 'ಕನ್ನಡ'}</Link>
          <button className="chip" onClick={toggleTheme} aria-pressed={theme === 'dark'} title={t(lang, 'dark')}>{theme === 'dark' ? '☀' : '☾'}</button>
          {s && s.show_login_button === '1' && <a className="chip" href="/admin/login">{t(lang, 'login')}</a>}
        </div>
      </div></div>
      <div className="masthead"><div className="wrap">
        <div className="mast-side datebox" />
        <Link to={`/${lang}`} className="brand" aria-label={name}>
          {showImg && <img src={mediaUrl(s.logo)} alt={showText ? '' : name} style={{ '--logo-h': `${Number(s.logo_height) || 56}px`, '--logo-w': Number(s.logo_width) ? `${Number(s.logo_width)}px` : 'auto' }} />}
          {showText && <span><span className="name">{name}</span>{tag && <span className="tag">{tag}</span>}</span>}
        </Link>
        <div className="mast-side end">{(!s || s.show_search !== '0') && <SearchBox lang={lang} />}</div>
      </div></div>
      <nav className="mainnav" aria-label="Main"><div className="wrap"><button type="button" className={`burger${mOpen ? ' open' : ''}`} aria-label="Menu" aria-expanded={mOpen} aria-controls="mobile-menu" onClick={() => setMOpen(!mOpen)}><span /><span /><span /></button><span className="burger-label">{mOpen ? (lang === 'kn' ? 'ಮುಚ್ಚಿ' : 'Close') : (lang === 'kn' ? 'ಮೆನು' : 'Menu')}</span><div className="mnav-search"><SearchBox lang={lang} /></div><div className="navlist">
        {(nav || []).map((n) => (n.children && n.children.length ? <NavGroup key={n.id} n={n} lang={lang} /> : <NavLeaf key={n.id} n={n} lang={lang} />))}
      </div>{mOpen && <MobileMenu nav={nav} lang={lang} onClose={() => setMOpen(false)} />}</div></nav>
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
      <div className="label">{lang === 'en' ? t(lang, 'breaking') : 'ಬ್ರೇಕಿಂಗ್ ಬ್ಲಾಗ್'}</div>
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

// Visitor counter shown in the footer. Counts each visitor once per day (server side, hashed IP).
function VisitorStats({ lang }) {
  const { data } = useQuery({ queryKey: ['visit'], queryFn: () => api.post('/visit').then((r) => r.data.data), staleTime: Infinity, retry: 0 });
  
  const fmt = (n) => (n == null ? '–' : Number(n).toLocaleString('en-IN'));
  const kn = lang !== 'en';
  return (
    <div className="visitors" aria-label={kn ? 'ಸಂದರ್ಶಕರು' : 'Visitors'}>
      <div className="vis-pill"><span className="vis-ico" aria-hidden>👁</span><span className="vis-n">{fmt(data && data.today)}</span><span className="vis-l">{kn ? 'ಇಂದಿನ ಸಂದರ್ಶಕರು' : 'Visitors today'}</span></div>
      <div className="vis-pill"><span className="vis-ico" aria-hidden>👥</span><span className="vis-n">{fmt(data && data.total)}</span><span className="vis-l">{kn ? 'ಒಟ್ಟು ಸಂದರ್ಶಕರು' : 'Total visitors'}</span></div>
    </div>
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
          <div><h4>{t(lang, 'quick_links')}</h4><ul>{(pages || []).map((p) => <li key={p.slug}><Link to={`/${lang}/page/${p.slug}`}>{p.title}</Link></li>)}</ul></div>
          <div><h4>{t(lang, 'category')}</h4><ul>{(cats || []).filter((c) => !c.parent_id).slice(0, 8).map((c) => <li key={c.id}><Link to={`/${lang}/category/${c.slug}`}>{c[`name_${lang}`]}</Link></li>)}</ul></div>
          <div><h4>{t(lang, 'newsletter')}</h4><Newsletter lang={lang} dark /></div>
        </div>
        <div className="copy"><span className="copy-t">© {new Date().getFullYear()} {s[`site_name_${lang}`]}. {t(lang, 'copyright')}.</span><VisitorStats lang={lang} /></div>
      </div>
    </footer>
  );
}
