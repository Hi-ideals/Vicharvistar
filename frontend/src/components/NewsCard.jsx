import { Link } from 'react-router-dom';
import { mediaUrl } from '../services/api';
import { pick, timeAgo, fmtDate, t } from '../utils/i18n';

// A news item with no featured image but a YouTube link shows the video's own thumbnail.
const ytId = (u) => { const m = String(u || '').match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : null; };
// show_image_home = 0 → the editor turned the featured image off for the home page and lists
// show_video_home = 0 → the editor turned the video off for the home page and lists
const off = (v) => v === 0 || v === false || v === '0';
const imgOn = (it) => !!it && !off(it.show_image_home);
export const videoOn = (it) => !!it && !!it.video_url && !off(it.show_video_home);
export const imgOf = (it) => (it && ((imgOn(it) && it.featured_image) || (videoOn(it) && ytId(it.video_url) ? `https://i.ytimg.com/vi/${ytId(it.video_url)}/hqdefault.jpg` : null))) || null;
// hide the picture area only when the editor switched the image off and no video picture is shown instead
export const hideImg = (it) => !!it && !imgOn(it) && !imgOf(it);
const PlayBadge = () => <span className="play-badge" aria-label="Video">▶</span>;
export const thumbOf = (u) => (u && /^\/uploads\/.+\.webp$/.test(u) && !u.endsWith('-thumb.webp') ? u.replace(/\.webp$/, '-thumb.webp') : u);

export function Thumb({ src, alt = '', title = '', thumb = true, eager = false, children }) {
  const url = thumb ? thumbOf(src) : src;
  return (
    <div className="thumb">
      {src ? (
        <img src={mediaUrl(url)} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async"
          onError={(e) => { if (url !== src && e.currentTarget.dataset.fb !== '1') { e.currentTarget.dataset.fb = '1'; e.currentTarget.src = mediaUrl(src); } }} />
      ) : <div className="noimg">{(title || '•').trim().charAt(0)}</div>}
      {children}
    </div>
  );
}

// "4 Nov 2026 · By Name · 💬 3" — shown straight after the headline
export function ByLine({ item, lang, hideComments = false }) {
  const by = pick({ n_kn: item.reporter_name_kn, n_en: item.reporter_name_en }, 'n', lang);
  const n = Number(item.comment_count || 0);
  return (
    <div className="byline">
      <span className="bl-date">{fmtDate(item.published_at, lang)}</span>
      {by && <span className="bl-by">{t(lang, 'by')} <b>{by}</b></span>}
      {!hideComments && <span className="bl-cm" title={`${n} ${t(lang, 'comments_n')}`}>💬 {n}</span>}
    </div>
  );
}

export const href = (lang, slug) => `/${lang}/blog/${slug}`;

export function NewsCard({ item, lang, big = false, showSummary = true, showCat = true }) {
  const cat = pick({ n_kn: item.category_name_kn, n_en: item.category_name_en }, 'n', lang);
  return (
    <article className={`card ${big ? 'big' : ''}`}>
      <Link to={href(lang, item.slug)} aria-label={item.title}>
        {hideImg(item)
          ? (showCat && cat && <div className="card-cat-noimg"><span className="tagpill">{cat}</span></div>)
          : <Thumb src={imgOf(item)} title={item.title} alt={item.image_caption || item.title} thumb={!big} eager={big}>
              {showCat && cat && <span className="tagpill">{cat}</span>}
              {videoOn(item) && <PlayBadge />}
            </Thumb>}
        <h3 className="headline">{item.title}</h3>
      </Link>
      <ByLine item={item} lang={lang} hideComments />
      {showSummary && item.summary && <p className="sum">{item.summary}</p>}
      <div className="meta card-foot">
        <Link to={href(lang, item.slug)} className="read-more">{t(lang, 'read_more')} →</Link>
        <Link to={href(lang, item.slug)} className="card-cm" title={`${Number(item.comment_count || 0)} ${t(lang, 'comments_n')}`} aria-label={`${Number(item.comment_count || 0)} ${t(lang, 'comments_n')}`}>💬 {Number(item.comment_count || 0)}</Link>
      </div>
    </article>
  );
}

export function RowCard({ item, lang }) {
  return (
    <Link to={href(lang, item.slug)} className="row-card">
      {item.featured_image !== undefined && !hideImg(item) && <Thumb src={imgOf(item)} title={item.title} alt={item.title} />}
      <div><h3 className="headline">{item.title}</h3><div className="meta"><span>{timeAgo(item.published_at, lang)}</span></div></div>
    </Link>
  );
}
// numbered list variant: image-less rows
export function NumberRow({ item, lang }) {
  return (
    <Link to={href(lang, item.slug)} className="row-card">
      <div><h3 className="headline">{item.title}</h3><div className="meta"><span>{timeAgo(item.published_at, lang)}</span>{item.views > 0 && <span>• {item.views}</span>}</div></div>
    </Link>
  );
}

export const CardSkeleton = ({ n = 3 }) => <div className="grid g-3">{Array.from({ length: n }).map((_, i) => <div key={i}><div className="skeleton" style={{ aspectRatio: '16/10' }} /><div className="skeleton" style={{ height: 18, marginTop: 10 }} /><div className="skeleton" style={{ height: 14, width: '60%', marginTop: 8 }} /></div>)}</div>;
