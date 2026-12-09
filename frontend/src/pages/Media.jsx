import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { mediaUrl } from '../services/api';
import { useLang, useSeo, useSettings } from '../hooks';
import { fmtDate, pick, t } from '../utils/i18n';
import { Thumb } from '../components/NewsCard';
import Pagination from '../components/Pagination';
import Lightbox from '../components/Lightbox';
import Share from '../components/Share';
import NotFound from './NotFound';

export function Videos() {
  const lang = useLang(); const [sp, setSp] = useSearchParams(); const page = Number(sp.get('page')) || 1; const cat = sp.get('category') || '';
  useSeo({ title: t(lang, 'videos'), lang });
  const { data } = useQuery({ queryKey: ['videos', page, cat], queryFn: () => api.get('/videos', { params: { page, limit: 12, category: cat || undefined } }).then((r) => r.data) });
  const feat = useQuery({ queryKey: ['videos-feat'], queryFn: () => api.get('/videos', { params: { featured: 1, limit: 1 } }).then((r) => r.data.data[0]) });
  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api.get('/categories').then((r) => r.data.data), staleTime: 300000 });
  return (
    <>
      <h1 className="headline" style={{ marginTop: 0 }}>{t(lang, 'videos')}</h1>
      <div className="tools" style={{ marginBottom: 16 }}>
        <button className={`chip ${!cat ? 'active' : ''}`} onClick={() => setSp({})}>{t(lang, 'all_categories')}</button>
        {(cats.data || []).filter((c) => !c.parent_id).slice(0, 12).map((c) => <button key={c.id} className={`chip ${cat === c.slug ? 'active' : ''}`} onClick={() => setSp({ category: c.slug })}>{c[`name_${lang}`]}</button>)}
      </div>
      {feat.data && page === 1 && !cat && <Link to={`/${lang}/video/${feat.data.slug}`} className="card vidcard big"><Thumb src={feat.data.thumbnail} thumb={false} title={feat.data[`title_${lang}`]} /><h3 className="headline">⭐ {t(lang, 'featured_video')}: {pick(feat.data, 'title', lang)}</h3></Link>}
      <div className="sec-head"><h2>{t(lang, 'latest_videos')}</h2></div>
      {data && !data.data.length && <div className="empty">{t(lang, 'no_news')}</div>}
      <div className="grid g-4">{(data ? data.data : []).map((v) => <Link key={v.id} to={`/${lang}/video/${v.slug}`} className="card vidcard"><Thumb src={v.thumbnail} thumb={false} title={v.title_en} /><h3 className="headline">{pick(v, 'title', lang)}</h3><div className="meta">{fmtDate(v.published_at, lang)} • {v.views} {t(lang, 'views')}</div></Link>)}</div>
      <Pagination meta={data && data.meta} onChange={(p) => setSp({ ...(cat ? { category: cat } : {}), page: p })} lang={lang} />
    </>
  );
}

export function VideoDetail() {
  const lang = useLang(); const { slug } = useParams();
  const { data: v, isError } = useQuery({ queryKey: ['video', slug], queryFn: () => api.get(`/videos/${slug}`).then((r) => r.data.data), retry: false });
  const { data: s } = useSettings();
  useSeo({ title: v && s ? `${pick(v, 'title', lang)} | ${s[`site_name_${lang}`]}` : undefined, description: v && pick(v, 'description', lang), image: v && v.thumbnail, lang });
  if (isError) return <NotFound />; if (!v) return <div className="skeleton" style={{ aspectRatio: '16/9' }} />;
  return (
    <div className="layout">
      <div>
        <div className="player">{v.source === 'youtube' ? <iframe title={v.title_en} src={`https://www.youtube-nocookie.com/embed/${v.youtube_id}`} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen /> : <video controls preload="metadata" poster={mediaUrl(v.thumbnail)} src={mediaUrl(v.video_url)} />}</div>
        <h1 className="headline">{pick(v, 'title', lang)}</h1>
        <div className="meta">{fmtDate(v.published_at, lang)} • {v.views} {t(lang, 'views')}{v.category_slug && <> • <Link to={`/${lang}/category/${v.category_slug}`}>{v[`category_name_${lang}`]}</Link></>}</div>
        <p>{pick(v, 'description', lang)}</p>
        <Share url={`${window.location.origin}/${lang}/video/${v.slug}`} title={pick(v, 'title', lang)} lang={lang} />
      </div>
      <aside className="sidebar"><div className="box"><h2>{t(lang, 'latest_videos')}</h2>{v.related.map((r) => <Link key={r.id} to={`/${lang}/video/${r.slug}`} className="row-card"><Thumb src={r.thumbnail} thumb={false} title={r.title_en} /><div><h3 className="headline">{pick(r, 'title', lang)}</h3></div></Link>)}</div></aside>
    </div>
  );
}

export function Galleries() {
  const lang = useLang(); const [sp, setSp] = useSearchParams(); const page = Number(sp.get('page')) || 1;
  useSeo({ title: t(lang, 'galleries'), lang });
  const { data } = useQuery({ queryKey: ['galleries', page], queryFn: () => api.get('/galleries', { params: { page, limit: 12 } }).then((r) => r.data) });
  return (<>
    <h1 className="headline" style={{ marginTop: 0 }}>{t(lang, 'galleries')}</h1>
    {data && !data.data.length && <div className="empty">{t(lang, 'no_news')}</div>}
    <div className="grid g-4">{(data ? data.data : []).map((g) => <Link key={g.id} to={`/${lang}/gallery/${g.slug}`} className="card"><Thumb src={g.cover_image} title={g.title_en} /><h3 className="headline">{pick(g, 'title', lang)}</h3><div className="meta">{g.image_count} {t(lang, 'photos')}{g.event_date && ` • ${fmtDate(`${g.event_date} 00:00:00`, lang)}`}</div></Link>)}</div>
    <Pagination meta={data && data.meta} onChange={(p) => setSp({ page: p })} lang={lang} />
  </>);
}

export function GalleryDetail() {
  const lang = useLang(); const { slug } = useParams(); const [idx, setIdx] = useState(null);
  const { data: g, isError } = useQuery({ queryKey: ['gallery', slug], queryFn: () => api.get(`/galleries/${slug}`).then((r) => r.data.data), retry: false });
  const { data: s } = useSettings();
  useSeo({ title: g && s ? `${pick(g, 'title', lang)} | ${s[`site_name_${lang}`]}` : undefined, description: g && pick(g, 'description', lang), image: g && g.cover_image, lang });
  if (isError) return <NotFound />; if (!g) return <div className="skeleton" style={{ height: 300 }} />;
  const imgs = g.images.map((i) => ({ url: i.image_url, caption: pick(i, 'caption', lang) }));
  return (<>
    <h1 className="headline" style={{ marginTop: 0 }}>{pick(g, 'title', lang)}</h1>
    <div className="meta" style={{ marginBottom: 8 }}>{g.event_date && fmtDate(`${g.event_date} 00:00:00`, lang)} • {imgs.length} {t(lang, 'photos')}</div>
    <p>{pick(g, 'description', lang)}</p>
    <Share url={`${window.location.origin}/${lang}/gallery/${g.slug}`} title={pick(g, 'title', lang)} lang={lang} />
    <div className="mosaic" style={{ marginTop: 18 }}>{imgs.map((im, i) => <button key={i} onClick={() => setIdx(i)} aria-label={im.caption || `Photo ${i + 1}`}><img src={mediaUrl(/^\/uploads\/.+\.webp$/.test(im.url) && !im.url.endsWith('-thumb.webp') ? im.url : im.url)} alt={im.caption || ''} loading="lazy" /></button>)}</div>
    {idx !== null && <Lightbox images={imgs} index={idx} onIndex={setIdx} onClose={() => setIdx(null)} />}
  </>);
}

export function StaticPage() {
  const lang = useLang(); const { slug } = useParams(); const { data: s } = useSettings();
  const { data: p, isError } = useQuery({ queryKey: ['page', slug, lang], queryFn: () => api.get(`/pages/${slug}`, { params: { lang } }).then((r) => r.data.data), retry: false });
  useSeo({ title: p && s ? `${p.meta_title || p.title} | ${s[`site_name_${lang}`]}` : undefined, description: p && p.meta_description, lang });
  if (isError) return <NotFound />; if (!p) return <div className="skeleton" style={{ height: 300 }} />;
  return <article className="article" style={{ maxWidth: 820, margin: '0 auto' }}><h1>{p.title}</h1><div className="body" dangerouslySetInnerHTML={{ __html: p.content }} /></article>;
}
