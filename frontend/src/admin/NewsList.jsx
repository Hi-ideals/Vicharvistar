import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { mediaUrl } from '../services/api';
import { useAuth } from '../store/AuthContext';
import { BulkBar, Confirm, Pager, RowCheck, SelectAll, StatusBadge, dt, runBulk, toast, toastErr, useSelection } from './ui';

const STATUS = ['', 'draft', 'pending', 'published', 'scheduled', 'archived'];

export default function NewsList() {
  const { can } = useAuth(); const qc = useQueryClient(); const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(''); const [page, setPage] = useState(1); const [limit, setLimit] = useState(20); const [del, setDel] = useState(null);
  const status = sp.get('status') || ''; const category_id = sp.get('category_id') || ''; const district_id = sp.get('district_id') || ''; const sort = sp.get('sort') || 'newest';
  const flag = sp.get('flag') || '';
  const params = { page, limit, q: q || undefined, status: status || undefined, category_id: category_id || undefined, district_id: district_id || undefined, sort, ...(flag ? { [flag]: 1 } : {}) };
  const { data, isLoading } = useQuery({ queryKey: ['admin-news', params], queryFn: () => api.get('/admin/news', { params }).then((r) => r.data), placeholderData: (p) => p });
  const cats = useQuery({ queryKey: ['opts', 'categories'], queryFn: () => api.get('/admin/categories', { params: { limit: 200 } }).then((r) => r.data.data), staleTime: 60000 });
  const dists = useQuery({ queryKey: ['opts', 'districts'], queryFn: () => api.get('/admin/districts', { params: { limit: 200 } }).then((r) => r.data.data), staleTime: 60000 });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin-news'] }); qc.invalidateQueries({ queryKey: ['dash'] }); };
  const setParam = (k, v) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n); setPage(1); };
  const setStatus = useMutation({ mutationFn: ({ id, status }) => api.patch(`/admin/news/${id}/status`, { status }), onSuccess: (r) => { toast(r.data.message); refresh(); }, onError: toastErr });
  const dup = useMutation({ mutationFn: (id) => api.post(`/admin/news/${id}/duplicate`), onSuccess: () => { toast('Duplicated as draft'); refresh(); }, onError: toastErr });
  const remove = useMutation({ mutationFn: (id) => api.delete(`/admin/news/${id}`), onSuccess: () => { toast('Deleted'); setDel(null); refresh(); }, onError: (e) => { toastErr(e); setDel(null); } });
  const canPublish = can('publish') || can('approve');
  const S = useSelection(data && data.data); const [bulkDel, setBulkDel] = useState(false);
  const bulkStatus = async (st, label) => { await runBulk(S.sel, (id) => api.patch(`/admin/news/${id}/status`, { status: st }), label); S.clear(); refresh(); };
  const bulkDelete = async () => { setBulkDel(false); await runBulk(S.sel, (id) => api.delete(`/admin/news/${id}`), 'deleted'); S.clear(); refresh(); };
  return (
    <>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <h4 className="m-0 me-auto">Blogs</h4>
        <input className="form-control" style={{ maxWidth: 240 }} placeholder="Search headline or summary…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select className="form-select" style={{ maxWidth: 160 }} value={category_id} onChange={(e) => setParam('category_id', e.target.value)}><option value="">All categories</option>{(cats.data || []).map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}</select>
        <select className="form-select" style={{ maxWidth: 150 }} value={district_id} onChange={(e) => setParam('district_id', e.target.value)}><option value="">All districts</option>{(dists.data || []).map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}</select>
        <select className="form-select" style={{ maxWidth: 140 }} value={flag} onChange={(e) => setParam('flag', e.target.value)}><option value="">Any flag</option><option value="featured">Featured</option><option value="breaking">Breaking</option><option value="trending">Trending</option></select>
        <select className="form-select" style={{ maxWidth: 140 }} value={sort} onChange={(e) => setParam('sort', e.target.value)}><option value="newest">Newest</option><option value="published">Published date</option><option value="views">Most viewed</option><option value="priority">Priority</option></select>
        {can('create') && <Link className="btn btn-danger" to="/admin/news/new">+ New article</Link>}
      </div>
      <ul className="nav nav-pills mb-3">{STATUS.map((s) => <li key={s} className="nav-item"><button className={`nav-link py-1 ${status === s ? 'active bg-dark' : 'text-dark'}`} onClick={() => setParam('status', s)}>{s || 'All'}</button></li>)}</ul>
      <BulkBar s={S}>
        {canPublish && <button className="btn btn-sm btn-success" onClick={() => bulkStatus('published', 'published')}>Publish</button>}
        {canPublish && <button className="btn btn-sm btn-outline-secondary" onClick={() => bulkStatus('draft', 'moved to draft')}>Move to draft</button>}
        {canPublish && <button className="btn btn-sm btn-outline-secondary" onClick={() => bulkStatus('archived', 'archived')}>Archive</button>}
        <button className="btn btn-sm btn-outline-danger" onClick={() => setBulkDel(true)}>Delete</button>
      </BulkBar>
      <div className="panel p-0"><div className="table-responsive"><table className="table table-hover mb-0">
        <thead><tr><th style={{ width: 36 }}><SelectAll s={S} /></th><th /><th>Headline</th><th>Category / District</th><th>Status</th><th>Flags</th><th>Views</th><th>Published</th><th className="text-end">Actions</th></tr></thead>
        <tbody>
          {(data ? data.data : []).map((n) => (
            <tr key={n.id} className={S.has(n.id) ? 'row-sel' : ''}>
              <td><RowCheck s={S} id={n.id} /></td>
              <td style={{ width: 64 }}>{(() => { const yt = String(n.video_url || '').match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/); const src = n.featured_image ? mediaUrl(n.featured_image) : yt ? `https://i.ytimg.com/vi/${yt[1]}/mqdefault.jpg` : null; return src ? <img className="thumb-sm" src={src} alt="" /> : <div className="thumb-sm" />; })()}</td>
              <td style={{ maxWidth: 380 }}><Link to={`/admin/news/${n.id}`} className="fw-semibold text-decoration-none">{n.title_kn || n.title_en}</Link>{n.title_kn && n.title_en && <div className="small text-muted">{n.title_en}</div>}<div className="small text-muted">{n.created_by_name}{n.reporter_name_en && ` · reporter: ${n.reporter_name_en}`}</div></td>
              <td className="small">{n.category_name_en || '—'}<br /><span className="text-muted">{n.district_name_en || ''}</span></td>
              <td><StatusBadge s={n.status} />{n.status === 'scheduled' && <div className="small text-muted">{dt(n.scheduled_at)}</div>}</td>
              <td className="small">{n.is_featured ? '★ ' : ''}{n.is_breaking ? '⚡ ' : ''}{n.is_trending ? '↗ ' : ''}{n.is_editors_pick ? '✎' : ''}</td>
              <td>{n.views}</td><td className="small">{n.published_at ? dt(n.published_at) : '—'}</td>
              <td className="text-end text-nowrap">
                {n.status === 'pending' && canPublish && <button className="btn btn-sm btn-success me-1" onClick={() => setStatus.mutate({ id: n.id, status: 'published' })}>Approve & publish</button>}
                {n.status === 'published' && <a className="btn btn-sm btn-outline-secondary me-1" href={`/kn/news/${n.slug}`} target="_blank" rel="noopener noreferrer">View</a>}
                <Link className="btn btn-sm btn-outline-primary me-1" to={`/admin/news/${n.id}`}>Edit</Link>
                {can('create') && <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => dup.mutate(n.id)}>Duplicate</button>}
                {canPublish && n.status !== 'archived' && <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => setStatus.mutate({ id: n.id, status: 'archived' })}>Archive</button>}
                <button className="btn btn-sm btn-outline-danger" onClick={() => setDel(n)}>Delete</button>
              </td>
            </tr>))}
          {data && !data.data.length && <tr><td colSpan={9} className="text-center text-muted py-4">No articles match.</td></tr>}
          {isLoading && <tr><td colSpan={9} className="text-center py-4">Loading…</td></tr>}
        </tbody></table></div></div>
      <Pager meta={data && data.meta} onChange={setPage} onLimit={(n) => { setLimit(n); setPage(1); }} />
      {bulkDel && <Confirm text={`Delete ${S.count} selected article(s)? This cannot be undone.`} onNo={() => setBulkDel(false)} onYes={bulkDelete} />}
      {del && <Confirm text={`Delete “${del.title_kn || del.title_en}”?`} onNo={() => setDel(null)} onYes={() => remove.mutate(del.id)} />}
    </>
  );
}
