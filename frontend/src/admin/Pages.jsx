import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuth } from '../store/AuthContext';
import RichEditor from './RichEditor';
import { Confirm, Modal, toast, toastErr } from './ui';

const empty = { slug: '', is_published: true, show_in_footer: true, sort_order: 0, translations: { kn: { title: '', content: '', meta_title: '', meta_description: '' }, en: { title: '', content: '', meta_title: '', meta_description: '' } } };

function Editor({ id, onClose, onSaved }) {
  const [f, setF] = useState(null); const [tab, setTab] = useState('kn'); const [busy, setBusy] = useState(false);
  useEffect(() => { if (id) api.get(`/admin/pages/${id}`).then((r) => { const d = r.data.data; setF({ ...empty, ...d, translations: { kn: { ...empty.translations.kn, ...(d.translations.kn || {}) }, en: { ...empty.translations.en, ...(d.translations.en || {}) } } }); }).catch(toastErr); else setF(empty); }, [id]);
  if (!f) return null;
  const setT = (k, v) => setF({ ...f, translations: { ...f.translations, [tab]: { ...f.translations[tab], [k]: v } } });
  const save = async () => {
    setBusy(true);
    const tr = Object.fromEntries(['kn', 'en'].filter((l) => f.translations[l].title).map((l) => [l, { title: f.translations[l].title, content: f.translations[l].content, meta_title: f.translations[l].meta_title, meta_description: f.translations[l].meta_description }]));
    try { const body = { slug: f.slug || undefined, is_published: f.is_published, show_in_footer: f.show_in_footer, sort_order: Number(f.sort_order) || 0, translations: tr }; if (id) await api.put(`/admin/pages/${id}`, body); else await api.post('/admin/pages', body); toast('Page saved'); onSaved(); } catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  const t = f.translations[tab];
  return (
    <Modal wide title={id ? 'Edit page' : 'New page'} onClose={onClose} footer={<><button className="btn btn-light" onClick={onClose}>Cancel</button><button className="btn btn-danger" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save page'}</button></>}>
      <ul className="nav nav-tabs mb-3">{['kn', 'en'].map((l) => <li key={l} className="nav-item"><button className={`nav-link ${tab === l ? 'active' : ''}`} onClick={() => setTab(l)}>{l === 'kn' ? 'ಕನ್ನಡ' : 'English'} {f.translations[l].title && '✓'}</button></li>)}</ul>
      <input className={`form-control form-control-lg mb-3 ${tab === 'kn' ? 'kn-input' : ''}`} placeholder="Page title" value={t.title} onChange={(e) => setT('title', e.target.value)} />
      <RichEditor key={tab} value={t.content} onChange={(v) => setT('content', v)} />
      <div className="row g-2 mt-2"><div className="col-md-6"><input className="form-control" placeholder="SEO title" value={t.meta_title || ''} onChange={(e) => setT('meta_title', e.target.value)} /></div><div className="col-md-6"><input className="form-control" placeholder="SEO description" value={t.meta_description || ''} onChange={(e) => setT('meta_description', e.target.value)} /></div></div>
      <div className="row g-2 mt-2 align-items-center"><div className="col-md-4"><input className="form-control" placeholder="URL slug (auto)" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} disabled={!!id} /></div>
        <div className="col-md-4"><div className="form-check form-switch"><input className="form-check-input" type="checkbox" id="pp" checked={!!f.is_published} onChange={(e) => setF({ ...f, is_published: e.target.checked })} /><label htmlFor="pp" className="form-check-label">Published</label></div></div>
        <div className="col-md-4"><div className="form-check form-switch"><input className="form-check-input" type="checkbox" id="pf" checked={!!f.show_in_footer} onChange={(e) => setF({ ...f, show_in_footer: e.target.checked })} /><label htmlFor="pf" className="form-check-label">Show in footer</label></div></div></div>
    </Modal>
  );
}

export default function Pages() {
  const { can } = useAuth(); const qc = useQueryClient(); const [edit, setEdit] = useState(null); const [del, setDel] = useState(null);
  const { data } = useQuery({ queryKey: ['admin-pages'], queryFn: () => api.get('/admin/pages').then((r) => r.data.data) });
  const remove = useMutation({ mutationFn: (id) => api.delete(`/admin/pages/${id}`), onSuccess: () => { toast('Deleted'); qc.invalidateQueries({ queryKey: ['admin-pages'] }); setDel(null); }, onError: toastErr });
  const w = can('publish');
  return (
    <>
      <div className="d-flex align-items-center mb-3"><h4 className="m-0 me-auto">Pages</h4>{w && <button className="btn btn-danger" onClick={() => setEdit({})}>+ New page</button>}</div>
      <div className="panel p-0"><table className="table table-hover mb-0"><thead><tr><th>Kannada</th><th>English</th><th>Slug</th><th>Published</th><th>Footer</th><th className="text-end">Actions</th></tr></thead>
        <tbody>{(data || []).map((p) => <tr key={p.id}><td>{p.title_kn || '—'}</td><td>{p.title_en || '—'}</td><td className="text-muted">/{p.slug}</td><td>{p.is_published ? '✔' : '—'}</td><td>{p.show_in_footer ? '✔' : '—'}</td>
          <td className="text-end text-nowrap">{w ? <><button className="btn btn-sm btn-outline-primary me-1" onClick={() => setEdit({ id: p.id })}>Edit</button><button className="btn btn-sm btn-outline-danger" onClick={() => setDel(p)}>Delete</button></> : '—'}</td></tr>)}</tbody></table></div>
      {edit && <Editor id={edit.id} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); qc.invalidateQueries({ queryKey: ['admin-pages'] }); }} />}
      {del && <Confirm text={`Delete page “${del.title_en || del.title_kn}”?`} onNo={() => setDel(null)} onYes={() => remove.mutate(del.id)} />}
    </>
  );
}
