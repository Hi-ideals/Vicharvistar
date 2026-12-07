import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errMsg, mediaUrl } from '../services/api';
import { useLang, useSeo, useSettings } from '../hooks';
import { fmtDateTime, pick, t } from '../utils/i18n';
import { NewsCard, RowCard, Thumb, href } from '../components/NewsCard';
import AdSlot from '../components/AdSlot';
import Share from '../components/Share';
import NotFound from './NotFound';
import { addRecent } from '../utils/recent';

function Comments({ slug, lang, enabled }) {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['comments', slug], queryFn: () => api.get(`/news/${slug}/comments`).then((r) => r.data.data) });
  const [f, setF] = useState({ author_name: '', author_email: '', body: '' }); const [msg, setMsg] = useState(null);
  const m = useMutation({ mutationFn: () => api.post(`/news/${slug}/comments`, f), onSuccess: () => { setMsg({ ok: t(lang, 'comment_pending') }); setF({ author_name: '', author_email: '', body: '' }); qc.invalidateQueries({ queryKey: ['comments', slug] }); }, onError: (e) => setMsg({ err: errMsg(e) }) });
  if (!enabled) return null;
  return (
    <section className="noprint" style={{ marginTop: 30 }}>
      <div className="sec-head"><h2>{t(lang, 'comments')} ({data ? data.length : 0})</h2></div>
      {(data || []).map((c) => <div key={c.id} className="comment"><b>{c.author_name}</b> <span className="meta">{fmtDateTime(c.created_at, lang)}</span><p style={{ margin: '4px 0 0' }}>{c.body}</p></div>)}
      <form className="form" style={{ marginTop: 16 }} onSubmit={(e) => { e.preventDefault(); setMsg(null); m.mutate(); }}>
        <input required placeholder={t(lang, 'name')} value={f.author_name} maxLength={120} onChange={(e) => setF({ ...f, author_name: e.target.value })} />
        <input type="email" placeholder={t(lang, 'email')} value={f.author_email} onChange={(e) => setF({ ...f, author_email: e.target.value })} />
        <textarea required rows={3} placeholder={t(lang, 'your_comment')} value={f.body} maxLength={2000} onChange={(e) => setF({ ...f, body: e.target.value })} />
        <button className="btn-red" disabled={m.isPending}>{t(lang, 'post_comment')}</button>
        {msg && <p role="status" style={{ color: msg.err ? 'var(--red)' : 'green' }}>{msg.ok || msg.err}</p>}
      </form>
    </section>
  );
}

export default function Article() {
  const lang = useLang(); const { slug } = useParams(); const { data: s } = useSettings();
  const { data: n, isLoading, isError, error } = useQuery({ queryKey: ['article', slug, lang], queryFn: () => api.get(`/news/${slug}`, { params: { lang } }).then((r) => r.data.data), retry: false });
  const [size, setSize] = useState(() => { try { return Number(localStorage.getItem('article_size')) || 18; } catch { return 18; } });
  useEffect(() => { document.documentElement.style.setProperty('--article-size', `${size / 16}rem`); try { localStorage.setItem('article_size', String(size)); } catch { /* ignore */ } }, [size]);
  useEffect(() => { if (n) { api.post(`/news/${slug}/view`).catch(() => {}); addRecent({ slug, title: n.title, image: n.featured_image, lang }); } }, [n?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useSeo({ title: n && s ? `${n.seo.meta_title || n.title} | ${s[`site_name_${lang}`]}` : undefined, description: n && (n.seo.meta_description || n.summary), image: n && n.seo.og_image, lang });
  if (isLoading) return <div className="skeleton" style={{ height: 420 }} />;
  if (isError) return error?.response?.status === 404 ? <NotFound /> : <div className="empty">{t(lang, 'error')}</div>;
  const catName = pick({ c_kn: n.category_name_kn, c_en: n.category_name_en }, 'c', lang);
  const distName = pick({ d_kn: n.district_name_kn, d_en: n.district_name_en }, 'd', lang);
  const rep = pick({ r_kn: n.reporter_name_kn, r_en: n.reporter_name_en }, 'r', lang);
  const url = `${window.location.origin}/${lang}/news/${n.slug}`;
  return (
    <div className="layout">
      <article className="article">
        <nav className="crumbs noprint" aria-label="Breadcrumb"><Link to={`/${lang}`}>{t(lang, 'home')}</Link>{catName && <>› <Link to={`/${lang}/category/${n.category_slug}`}>{catName}</Link></>}</nav>
        {n.content_lang !== lang && <p className="meta" style={{ color: 'var(--red)' }}>{t(lang, 'fallback_lang')}</p>}
        <h1>{n.title}</h1>
        {n.subtitle && <p className="sub">{n.subtitle}</p>}
        <div className="byline">
          {rep && <span>{t(lang, 'by')}: <b>{rep}</b></span>}
          {distName && <Link to={`/${lang}/district/${n.district_slug}`}><b>{distName}</b></Link>}
          {catName && <span className="tagpill">{catName}</span>}
          <span>{t(lang, 'published')}: {fmtDateTime(n.published_at, lang)}</span>
          {n.updated_at && n.updated_at !== n.created_at && Math.abs(new Date(n.updated_at) - new Date(n.published_at)) > 60000 && <span>{t(lang, 'updated')}: {fmtDateTime(n.updated_at, lang)}</span>}
          <span>⏱ {n.reading_time} {t(lang, 'min_read')}</span>
        </div>
        <div className="tools noprint" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
          <Share url={url} title={n.title} lang={lang} />
          <div className="tools">
            <span className="meta">{t(lang, 'font_size')}</span>
            <button className="chip" onClick={() => setSize((v) => Math.max(14, v - 2))} aria-label="Decrease font size">A−</button>
            <button className="chip" onClick={() => setSize((v) => Math.min(30, v + 2))} aria-label="Increase font size">A+</button>
            <button className="chip" onClick={() => window.print()}>🖨 {t(lang, 'print')}</button>
          </div>
        </div>
        {n.featured_image && <figure className="lead"><img src={mediaUrl(n.featured_image)} alt={n.image_caption || n.title} fetchPriority="high" />{(n.image_caption || n.image_credit) && <figcaption>{n.image_caption}{n.image_credit && ` — ${n.image_credit}`}</figcaption>}</figure>}
        {n.video_url && <div className="player" style={{ marginBottom: 18 }}>{/youtube\.com|youtu\.be/.test(n.video_url) ? <iframe title={n.title} src={`https://www.youtube-nocookie.com/embed/${(n.video_url.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/) || [])[1]}`} allowFullScreen  referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" /> : <video controls src={mediaUrl(n.video_url)} />}</div>}
        <AdSlot position="article" />
        {/* Content is sanitised server-side (sanitize-html allow-list) before it is stored. */}
        <div className="body" dangerouslySetInnerHTML={{ __html: String(n.content || '').replace(/<iframe(?![^>]*referrerpolicy)/gi, '<iframe referrerpolicy="strict-origin-when-cross-origin"') }} />
        {n.tags.length > 0 && <div className="tools noprint" style={{ marginTop: 16 }}><span className="meta">{t(lang, 'tags')}:</span>{n.tags.map((tg) => <Link key={tg.slug} className="chip" to={`/${lang}/search?q=${encodeURIComponent(tg[`name_${lang}`] || tg.name_kn || tg.name_en)}`}>#{tg[`name_${lang}`] || tg.name_kn || tg.name_en}</Link>)}</div>}
        <AdSlot position="article" />
        <div className="prevnext noprint">
          {n.prev ? <Link to={href(lang, n.prev.slug)}><small>‹ {t(lang, 'prev')}</small>{n.prev.title}</Link> : <span />}
          {n.next ? <Link to={href(lang, n.next.slug)}><small>{t(lang, 'next')} ›</small>{n.next.title}</Link> : <span />}
        </div>
        <Comments slug={n.slug} lang={lang} enabled={s && s.comments_enabled === '1' && n.allow_comments !== 0} />
        {n.related.length > 0 && <section className="noprint"><div className="sec-head"><h2>{t(lang, 'related')}</h2></div><div className="grid g-3">{n.related.slice(0, 3).map((i) => <NewsCard key={i.id} item={i} lang={lang} showSummary={false} />)}</div></section>}
      </article>
      <aside className="sidebar"><AdSlot position="sidebar" max={3} />
        {n.related.length > 3 && <div className="box" style={{ marginTop: 16 }}><h2>{t(lang, 'related')}</h2>{n.related.slice(3).map((i) => <RowCard key={i.id} item={i} lang={lang} />)}</div>}
      </aside>
    </div>
  );
}
