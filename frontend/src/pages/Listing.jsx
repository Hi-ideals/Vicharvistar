import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import api from '../services/api';
import { useLang, useSeo, useSettings } from '../hooks';
import { pick, t } from '../utils/i18n';
import { NewsCard, CardSkeleton, RowCard } from '../components/NewsCard';
import Pagination from '../components/Pagination';
import AdSlot from '../components/AdSlot';
import NotFound from './NotFound';

// One component for category, district, latest and search result pages.
export default function Listing({ kind }) {
  const lang = useLang(); const { slug } = useParams(); const [sp, setSp] = useSearchParams(); const { data: s } = useSettings();
  const page = Number(sp.get('page')) || 1;
  const f = useMemo(() => Object.fromEntries(['q', 'category', 'district', 'reporter', 'from', 'to', 'filter_lang', 'sort'].map((k) => [k, sp.get(k) || ''])), [sp]);
  const info = useQuery({ queryKey: [kind, slug], enabled: kind === 'category' || kind === 'district', retry: false, queryFn: () => api.get(`/${kind === 'category' ? 'categories' : 'districts'}/${slug}`).then((r) => r.data.data) });
  const params = { lang, page, limit: 12, ...(kind === 'category' ? { category: slug } : {}), ...(kind === 'district' ? { district: slug } : {}), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) };
  if (kind === 'category' || kind === 'district') { delete params.category; delete params.district; params[kind] = slug; if (kind === 'category' && f.district) params.district = f.district; if (kind === 'district' && f.category) params.category = f.category; }
  const { data, isLoading, isError } = useQuery({ queryKey: ['list', kind, slug, lang, page, f], queryFn: () => api.get('/news', { params }).then((r) => r.data), placeholderData: keepPreviousData });
  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api.get('/categories').then((r) => r.data.data), staleTime: 300000, enabled: kind === 'search' });
  const dists = useQuery({ queryKey: ['districts'], queryFn: () => api.get('/districts').then((r) => r.data.data), staleTime: 300000, enabled: kind === 'search' || kind === 'category' });
  const reps = useQuery({ queryKey: ['reporters'], queryFn: () => api.get('/reporters').then((r) => r.data.data), staleTime: 300000, enabled: kind === 'search' });

  const title = kind === 'latest' ? t(lang, 'latest') : kind === 'search' ? `${t(lang, 'search')}: ${f.q}` : info.data ? pick(info.data, 'name', lang) : '';
  const desc = info.data ? (pick(info.data, 'description', lang) || info.data.meta_description) : '';
  useSeo({ title: title && s ? `${info.data?.meta_title || title} | ${s[`site_name_${lang}`]}` : undefined, description: desc, image: info.data?.image, lang });
  if ((kind === 'category' || kind === 'district') && info.isError) return <NotFound />;

  const set = (k, v) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); n.delete('page'); setSp(n); };
  const setPage = (p) => { const n = new URLSearchParams(sp); n.set('page', p); setSp(n); };
  const showFilters = kind === 'search'; // filter bar hidden on category / district / latest pages

  return (
    <div className="layout">
      <div>
        <h1 className="headline" style={{ marginTop: 0, fontSize: 'clamp(1.5rem,3vw,2.2rem)' }}>{title}</h1>
        {desc && <p style={{ color: 'var(--ink-2)' }}>{desc}</p>}
        {showFilters && (
          <form className="filters" onSubmit={(e) => e.preventDefault()} aria-label="Filters">
            {kind === 'search' && <input type="search" defaultValue={f.q} placeholder={t(lang, 'search_ph')} onKeyDown={(e) => { if (e.key === 'Enter') set('q', e.currentTarget.value.trim()); }} aria-label={t(lang, 'search')} />}
            {kind === 'search' && <select value={f.category} onChange={(e) => set('category', e.target.value)} aria-label={t(lang, 'category')}><option value="">{t(lang, 'all_categories')}</option>{(cats.data || []).map((c) => <option key={c.id} value={c.slug}>{c[`name_${lang}`]}</option>)}</select>}
            {(kind === 'search' || kind === 'category') && <select value={f.district} onChange={(e) => set('district', e.target.value)} aria-label={t(lang, 'district')}><option value="">{t(lang, 'all_districts')}</option>{(dists.data || []).map((c) => <option key={c.id} value={c.slug}>{c[`name_${lang}`]}</option>)}</select>}
            {kind === 'search' && <select value={f.reporter} onChange={(e) => set('reporter', e.target.value)} aria-label={t(lang, 'reporter')}><option value="">{t(lang, 'reporter')}</option>{(reps.data || []).map((c) => <option key={c.id} value={c.id}>{c[`name_${lang}`]}</option>)}</select>}
            <input type="date" value={f.from} onChange={(e) => set('from', e.target.value)} aria-label={t(lang, 'date_from')} title={t(lang, 'date_from')} />
            <input type="date" value={f.to} onChange={(e) => set('to', e.target.value)} aria-label={t(lang, 'date_to')} title={t(lang, 'date_to')} />
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '.85rem' }}><input type="checkbox" checked={f.filter_lang === '1'} onChange={(e) => set('filter_lang', e.target.checked ? '1' : '')} /> {t(lang, 'lang_filter')}</label>
          </form>
        )}
        {data && kind === 'search' && <div className="meta" style={{ marginBottom: 12 }}>{t(lang, 'results')}: {data.meta.total}</div>}
        {isLoading && <CardSkeleton n={6} />}
        {isError && <div className="empty">{t(lang, 'error')}</div>}
        {data && !data.data.length && <div className="empty">{t(lang, 'no_news')}</div>}
        {data && data.data.length > 0 && (<>
          <div className="grid g-2">{data.data.slice(0, 2).map((i) => <NewsCard key={i.id} item={i} lang={lang} big />)}</div>
          <AdSlot position="between_news" />
          <div className="grid g-3" style={{ marginTop: 18 }}>{data.data.slice(2).map((i) => <NewsCard key={i.id} item={i} lang={lang} />)}</div>
        </>)}
        <Pagination meta={data && data.meta} onChange={setPage} lang={lang} />
      </div>
      <aside className="sidebar"><AdSlot position="sidebar" max={3} />
        {kind === 'category' && info.data && <div className="box"><h2>{t(lang, 'category')}</h2><Link to={`/${lang}/latest`} className="row-card" style={{ display: 'block' }}>{t(lang, 'latest')}</Link></div>}
      </aside>
    </div>
  );
}
