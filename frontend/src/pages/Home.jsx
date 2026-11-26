import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { mediaUrl } from '../services/api';
import { useLang, useSeo, useSettings } from '../hooks';
import { pick, t, fmtDate } from '../utils/i18n';
import { NewsCard, RowCard, NumberRow, CardSkeleton, Thumb, href } from '../components/NewsCard';
import SocialIcon from '../components/SocialIcon';
import AdSlot from '../components/AdSlot';
import { Newsletter } from '../components/Chrome';
import { getRecent } from '../utils/recent';

const Head = ({ title, to, lang }) => <div className="sec-head"><h2>{title}</h2>{to && <Link className="more" to={to}>{t(lang, 'view_all')} →</Link>}</div>;

function VideoStrip({ lang }) {
  const { data } = useQuery({ queryKey: ['videos-home'], queryFn: () => api.get('/videos', { params: { limit: 4 } }).then((r) => r.data.data), staleTime: 120000 });
  if (!data || !data.length) return null;
  return (<><Head title={t(lang, 'video_news')} to={`/${lang}/videos`} lang={lang} />
    <div className="grid g-4">{data.map((v) => (
      <Link key={v.id} to={`/${lang}/video/${v.slug}`} className="card vidcard"><Thumb src={v.thumbnail} title={v[`title_${lang}`]} thumb={false} /><h3 className="headline">{pick(v, 'title', lang)}</h3></Link>))}</div></>);
}
function GalleryStrip({ lang }) {
  const { data } = useQuery({ queryKey: ['galleries-home'], queryFn: () => api.get('/galleries', { params: { limit: 4 } }).then((r) => r.data.data), staleTime: 120000 });
  if (!data || !data.length) return null;
  return (<><Head title={t(lang, 'photo_gallery')} to={`/${lang}/galleries`} lang={lang} />
    <div className="grid g-4">{data.map((g) => (
      <Link key={g.id} to={`/${lang}/gallery/${g.slug}`} className="card"><Thumb src={g.cover_image} title={g[`title_${lang}`]} /><h3 className="headline">{pick(g, 'title', lang)}</h3><div className="meta">{g.image_count} {t(lang, 'photos')}{g.event_date && ` • ${fmtDate(`${g.event_date} 00:00:00`, lang)}`}</div></Link>))}</div></>);
}

const SLIDE_MS = 5000;
function HeroSlider({ items, lang }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef(null);
  const slideEls = useRef([]); const [vh, setVh] = useState(null);
  useLayoutEffect(() => {
    const fit = () => { const el = slideEls.current[i]; if (el) setVh(el.offsetHeight); };
    fit(); window.addEventListener('resize', fit); const t0 = setTimeout(fit, 400);
    return () => { window.removeEventListener('resize', fit); clearTimeout(t0); };
  }, [i, items]);
  const n = items.length;
  const go = (k) => setI(((k % n) + n) % n);
  const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (n < 2 || paused || reduced) return undefined;
    const id = setTimeout(() => setI((x) => (x + 1) % n), SLIDE_MS);
    return () => clearTimeout(id);
  }, [i, paused, n, reduced]);
  useEffect(() => {
    const vis = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, []);
  if (n < 2) return <NewsCard item={items[0]} lang={lang} big />;
  return (
    <div className="hslider" role="region" aria-roledescription="carousel" aria-label={t(lang, 'top_headlines')}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') go(i - 1); if (e.key === 'ArrowRight') go(i + 1); }}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - (touch.current ?? 0); if (Math.abs(d) > 40) go(d < 0 ? i + 1 : i - 1); touch.current = null; setPaused(false); }}>
      <div className="hs-view" style={vh ? { height: vh + 18 } : undefined}>
        <div className="hs-track" style={{ transform: `translateX(-${i * 100}%)` }}>
          {items.map((it, k) => (
            <div className="hs-slide" key={it.id} ref={(el) => { slideEls.current[k] = el; }} aria-hidden={k !== i} inert={k !== i ? '' : undefined} role="group" aria-label={`${k + 1} / ${n}`}>
              <NewsCard item={it} lang={lang} big />
            </div>
          ))}
        </div>
      </div>
      <button type="button" className="hs-arrow prev" aria-label="Previous" onClick={() => go(i - 1)}>‹</button>
      <button type="button" className="hs-arrow next" aria-label="Next" onClick={() => go(i + 1)}>›</button>
      <div className="hs-dots">
        {items.map((it, k) => <button type="button" key={it.id} className={k === i ? 'on' : ''} aria-label={`${k + 1}`} aria-current={k === i} onClick={() => go(k)} />)}
      </div>
      {!reduced && !paused && <div className="hs-bar" key={i} style={{ animationDuration: `${SLIDE_MS}ms` }} />}
    </div>
  );
}

export default function Home() {
  const lang = useLang(); const { data: s } = useSettings();
  const { data, isLoading, isError } = useQuery({ queryKey: ['home', lang], queryFn: () => api.get('/news/home', { params: { lang } }).then((r) => r.data), staleTime: 60000 });
  useSeo({ title: s ? `${s[`site_name_${lang}`]} – ${s[`tagline_${lang}`]}` : undefined, description: s && s[`tagline_${lang}`], lang });
  if (isLoading) return <><CardSkeleton n={3} /><div style={{ height: 24 }} /><CardSkeleton n={3} /></>;
  if (isError || !data) return <div className="empty">{t(lang, 'error')}</div>;
  const lead = data.featured.length ? data.featured : data.latest;
  const slides = lead.slice(0, 5);
  const ids = new Set(slides.map((x) => x.id));
  const side = [...lead.slice(5), ...data.latest].filter((x, k, a) => !ids.has(x.id) && a.findIndex((y) => y.id === x.id) === k).slice(0, 4);
  const empty = !data.latest.length;
  const recent = getRecent();
  if (empty) return <div className="empty"><h2>{t(lang, 'no_news')}</h2></div>;
  return (
    <>
      <Head title={t(lang, 'top_headlines')} lang={lang} />
      <div className="grid g-hero">
        <HeroSlider items={slides} lang={lang} />
        <div className="box" style={{ padding: '2px 14px' }}>{side.map((i) => <RowCard key={i.id} item={i} lang={lang} />)}</div>
      </div>
      <AdSlot position="home_banner" />
      <div className="layout" style={{ marginTop: 6 }}>
        <div>
          <Head title={t(lang, 'latest_updates')} to={`/${lang}/latest`} lang={lang} />
          <div className="grid g-3">{data.latest.slice(0, 6).map((i) => <NewsCard key={i.id} item={i} lang={lang} />)}</div>
          {data.sections.map((sec, idx) => (
            <section key={sec.slug}>
              <Head title={sec[`name_${lang}`]} to={`/${lang}/category/${sec.slug}`} lang={lang} />
              <div className="cat-block">
                <NewsCard item={sec.items[0]} lang={lang} showCat={false} />
                <div>{sec.items.slice(1, 5).map((i) => <RowCard key={i.id} item={i} lang={lang} />)}</div>
              </div>
              {idx % 3 === 1 && <AdSlot position="between_news" />}
            </section>
          ))}
          {data.special_reports.length > 0 && <><Head title={t(lang, 'special_reports')} to={`/${lang}/category/special-reports`} lang={lang} /><div className="grid g-2">{data.special_reports.slice(0, 4).map((i) => <NewsCard key={i.id} item={i} lang={lang} />)}</div></>}
          {data.opinion.length > 0 && <><Head title={t(lang, 'opinion')} to={`/${lang}/category/opinion`} lang={lang} /><div className="grid g-2">{data.opinion.slice(0, 4).map((i) => <NewsCard key={i.id} item={i} lang={lang} showCat={false} />)}</div></>}
          <VideoStrip lang={lang} />
          <GalleryStrip lang={lang} />
        </div>
        <aside className="sidebar">
          {data.trending.length > 0 && <div className="box list-num"><h2>{t(lang, 'trending')}</h2>{data.trending.map((i) => <NumberRow key={i.id} item={i} lang={lang} />)}</div>}
          <AdSlot position="sidebar" max={3} />
          {data.most_read.length > 0 && <div className="box list-num" style={{ marginTop: 16 }}><h2>{t(lang, 'most_read')}</h2>{data.most_read.map((i) => <NumberRow key={i.id} item={i} lang={lang} />)}</div>}
          {data.editors_picks.length > 0 && <div className="box" style={{ marginTop: 16 }}><h2>{t(lang, 'editors_picks')}</h2>{data.editors_picks.map((i) => <RowCard key={i.id} item={i} lang={lang} />)}</div>}
          {recent.length > 0 && <div className="box" style={{ marginTop: 16 }}><h2>{t(lang, 'recently_viewed')}</h2>{recent.map((r) => <Link key={r.slug} to={href(r.lang || lang, r.slug)} className="row-card"><Thumb src={r.image} title={r.title} /><div><h3 className="headline">{r.title}</h3></div></Link>)}</div>}
          {s && s.epaper_url && <a className="box" style={{ display: 'block', marginTop: 16, textAlign: 'center', padding: 16 }} href={s.epaper_url} target="_blank" rel="noopener noreferrer"><h2 style={{ border: 0, padding: 0 }}>📰 {t(lang, 'epaper')}</h2></a>}
          <div className="box" style={{ marginTop: 16 }}><h2>{t(lang, 'newsletter')}</h2><Newsletter lang={lang} /></div>
          {s && ['facebook_url', 'x_url', 'youtube_url', 'instagram_url'].some((k) => s[k]) && (
            <div className="box" style={{ marginTop: 16 }}><h2>{t(lang, 'follow_us')}</h2><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '6px 0' }}>
              {[['facebook_url', 'Facebook', 'facebook'], ['x_url', 'X', 'x'], ['youtube_url', 'YouTube', 'youtube'], ['instagram_url', 'Instagram', 'instagram']].filter(([k]) => s[k]).map(([k, l, n]) => <a key={k} className={`chip sb-pill sb-${n}`} href={s[k]} target="_blank" rel="noopener noreferrer"><SocialIcon name={n} size={15} />{l}</a>)}</div></div>)}
        </aside>
      </div>
    </>
  );
}
