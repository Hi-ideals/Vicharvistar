import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuth } from '../store/AuthContext';
import { fromLocalInput, toLocalInput } from '../utils/i18n';
import { Confirm, ImageField, Modal, Pager, toast, toastErr, BulkBar, RowCheck, SelectAll, runBulk, useSelection } from './ui';

function OptionsSelect({ field, register }) {
  const { data } = useQuery({ queryKey: ['opts', field.optionsFrom?.endpoint], enabled: !!field.optionsFrom, staleTime: 60000, queryFn: () => api.get(`/admin/${field.optionsFrom.endpoint}`, { params: { limit: 200 } }).then((r) => r.data.data) });
  const opts = field.options || (data || []).map((d) => ({ value: d[field.optionsFrom.value || 'id'], label: field.optionsFrom.label(d) }));
  return <select key={data ? 'ready' : 'loading'} className="form-select" {...register(field.name, { required: field.required })}><option value="">{field.required ? 'Select…' : '— none —'}</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
}

function MultiPick({ field, value, onChange }) {
  const { data } = useQuery({ queryKey: ['opts', field.optionsFrom.endpoint], staleTime: 60000, queryFn: () => api.get(`/admin/${field.optionsFrom.endpoint}`, { params: { limit: 200 } }).then((r) => r.data.data) });
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (<div><label className="form-label fw-semibold mb-1">{field.label}</label><div className="border rounded p-2" style={{ maxHeight: 150, overflowY: 'auto' }}>
    {(data || []).map((d) => <label key={d.id} className="d-inline-flex align-items-center gap-1 me-3 small"><input type="checkbox" checked={value.includes(d.id)} onChange={() => toggle(d.id)} />{field.optionsFrom.label(d)}</label>)}</div></div>);
}

const toForm = (fields, row) => Object.fromEntries(fields.map((f) => {
  const v = row ? row[f.name] : f.default;
  if (f.type === 'bool') return [f.name, row ? !!v : f.default ?? true];
  if (f.type === 'multi') return [f.name, v || []];
  if (f.type === 'datetime') return [f.name, toLocalInput(v)];
  return [f.name, v ?? ''];
}));
const toPayload = (fields, form) => Object.fromEntries(fields.filter((f) => !f.readOnlyOnEdit || true).map((f) => {
  const v = form[f.name];
  if (f.type === 'bool') return [f.name, !!v];
  if (f.type === 'datetime') return [f.name, fromLocalInput(v)];
  if (f.type === 'multi') return [f.name, v || []];
  if (f.type === 'number' || (f.type === 'select' && f.int)) return [f.name, v === '' || v == null ? null : Number(v)];
  return [f.name, v === '' ? null : v];
}));

/**
 * Generic list + modal create/edit screen for flat resources.
 * cfg: { title, endpoint, columns:[{key,label,render}], fields:[...], write: perm, search: bool, filters:[{name,label,options}], reorder: bool, extraActions(row), beforeSubmit(payload) }
 */
export default function CrudPage({ cfg }) {
  const { can } = useAuth(); const qc = useQueryClient();
  const [page, setPage] = useState(1); const [limit, setLimit] = useState(cfg.limit || 25); const [q, setQ] = useState(''); const [filters, setFilters] = useState({}); const [editing, setEditing] = useState(null); const [del, setDel] = useState(null);
  const canWrite = can(cfg.write || 'publish');
  const [bulkDel, setBulkDel] = useState(false);
  const key = ['crud', cfg.endpoint, page, limit, q, filters];
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => api.get(`/admin/${cfg.endpoint}`, { params: { page, limit, q: q || undefined, ...filters } }).then((r) => r.data), placeholderData: (p) => p });
  const invalidate = () => { qc.invalidateQueries({ queryKey: ['crud', cfg.endpoint] }); qc.invalidateQueries({ queryKey: ['opts'] }); };
  const remove = useMutation({ mutationFn: (id) => api.delete(`/admin/${cfg.endpoint}/${id}`), onSuccess: () => { toast('Deleted'); invalidate(); setDel(null); }, onError: (e) => { toastErr(e); setDel(null); } });
  const S = useSelection(data && data.data);
  const doBulkDelete = async () => { setBulkDel(false); await runBulk(S.sel, (id) => api.delete(`/admin/${cfg.endpoint}/${id}`), 'deleted'); S.clear(); invalidate(); };
  const move = async (row, dir) => {
    const ids = data.data.map((r) => r.id); const i = ids.indexOf(row.id); const j = i + dir; if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    try { await api.post(`/admin/${cfg.endpoint}/reorder`, { ids }); invalidate(); } catch (e) { toastErr(e); }
  };
  return (
    <>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <h4 className="m-0 me-auto">{cfg.title}</h4>
        {cfg.search !== false && <input className="form-control" style={{ maxWidth: 220 }} placeholder="Search…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />}
        {(cfg.filters || []).map((f) => <select key={f.name} className="form-select" style={{ maxWidth: 170 }} value={filters[f.name] ?? ''} onChange={(e) => { setFilters({ ...filters, [f.name]: e.target.value }); setPage(1); }}><option value="">{f.label}</option>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>)}
        {canWrite && <button className="btn btn-danger" onClick={() => setEditing({})}>+ Add new</button>}
      </div>
      {canWrite && <BulkBar s={S}><button className="btn btn-sm btn-outline-danger" onClick={() => setBulkDel(true)}>Delete selected</button></BulkBar>}
      <div className="panel p-0"><div className="table-responsive"><table className="table table-hover mb-0">
        <thead><tr>{canWrite && <th style={{ width: 36 }}><SelectAll s={S} /></th>}{cfg.columns.map((c) => <th key={c.label}>{c.label}</th>)}<th className="text-end">Actions</th></tr></thead>
        <tbody>
          {(data ? data.data : []).map((row) => (
            <tr key={row.id} className={S.has(row.id) ? 'row-sel' : ''}>{canWrite && <td><RowCheck s={S} id={row.id} /></td>}{cfg.columns.map((c) => <td key={c.label}>{c.render ? c.render(row) : row[c.key]}</td>)}
              <td className="text-end text-nowrap">
                {cfg.reorder && canWrite && <><button className="btn btn-sm btn-light" onClick={() => move(row, -1)} aria-label="Move up">↑</button><button className="btn btn-sm btn-light me-1" onClick={() => move(row, 1)} aria-label="Move down">↓</button></>}
                {cfg.extraActions && cfg.extraActions(row)}
                {canWrite ? <><button className="btn btn-sm btn-outline-primary me-1" onClick={() => api.get(`/admin/${cfg.endpoint}/${row.id}`).then((r) => setEditing(r.data.data)).catch(toastErr)}>Edit</button><button className="btn btn-sm btn-outline-danger" onClick={() => setDel(row)}>Delete</button></> : <span className="text-muted small">read-only</span>}
              </td></tr>))}
          {data && !data.data.length && <tr><td colSpan={cfg.columns.length + 2} className="text-center text-muted py-4">Nothing here yet.</td></tr>}
          {isLoading && <tr><td colSpan={cfg.columns.length + 2} className="text-center py-4">Loading…</td></tr>}
        </tbody></table></div></div>
      <Pager meta={data && data.meta} onChange={setPage} onLimit={(n) => { setLimit(n); setPage(1); }} />
      {editing && <FormModal cfg={cfg} row={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); invalidate(); }} />}
      {bulkDel && <Confirm text={`Delete ${S.count} selected item(s)? This cannot be undone.`} onNo={() => setBulkDel(false)} onYes={doBulkDelete} />}
      {del && <Confirm text={`Delete “${del[cfg.nameKey || 'id']}”? This cannot be undone.`} onNo={() => setDel(null)} onYes={() => remove.mutate(del.id)} />}
    </>
  );
}

function FormModal({ cfg, row, onClose, onSaved }) {
  const { register, handleSubmit, control, reset, watch } = useForm({ defaultValues: toForm(cfg.fields, row) });
  useEffect(() => reset(toForm(cfg.fields, row)), [row]); // eslint-disable-line react-hooks/exhaustive-deps
  const [busy, setBusy] = useState(false); const [errs, setErrs] = useState({});
  const submit = handleSubmit(async (form) => {
    setBusy(true); setErrs({});
    try {
      let payload = toPayload(cfg.fields, form); if (cfg.beforeSubmit) payload = cfg.beforeSubmit(payload, row);
      if (row) await api.put(`/admin/${cfg.endpoint}/${row.id}`, payload); else await api.post(`/admin/${cfg.endpoint}`, payload);
      toast(row ? 'Saved' : 'Created'); onSaved();
    } catch (e) { const d = e.response && e.response.data; if (d && d.details) setErrs(d.details); toastErr(e); } finally { setBusy(false); }
  });
  const w = watch();
  return (
    <Modal title={`${row ? 'Edit' : 'New'} ${cfg.singular || cfg.title}`} onClose={onClose} footer={<><button className="btn btn-light" onClick={onClose}>Cancel</button><button className="btn btn-danger" disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <form onSubmit={submit} className="row g-3">
        {cfg.fields.filter((f) => !f.showIf || f.showIf(w, !row)).map((f) => (
          <div key={f.name} className={f.half ? 'col-md-6' : 'col-12'}>
            {f.type === 'image' ? <Controller control={control} name={f.name} render={({ field }) => <ImageField label={f.label} value={field.value} onChange={(v) => field.onChange(v)} hint={f.hint} type={f.mediaType || 'image'} />} />
              : f.type === 'multi' ? <Controller control={control} name={f.name} render={({ field }) => <MultiPick field={f} value={field.value || []} onChange={field.onChange} />} />
              : f.type === 'bool' ? <div className="form-check form-switch"><input className="form-check-input" type="checkbox" id={f.name} {...register(f.name)} /><label className="form-check-label" htmlFor={f.name}>{f.label}</label></div>
              : <>
                <label className="form-label fw-semibold mb-1" htmlFor={f.name}>{f.label}{f.required && <span className="text-danger"> *</span>}</label>
                {f.type === 'textarea' ? <textarea id={f.name} rows={f.rows || 3} className={`form-control ${f.kn ? 'kn-input' : ''}`} {...register(f.name)} />
                  : f.type === 'select' ? <OptionsSelect field={f} register={register} />
                  : <input id={f.name} className={`form-control ${f.kn ? 'kn-input' : ''}`} type={f.type === 'datetime' ? 'datetime-local' : f.type === 'number' ? 'number' : 'text'} {...register(f.name, { required: f.required })} />}
                {f.hint && <div className="form-text">{f.hint}</div>}
              </>}
            {errs[f.name] && <div className="text-danger small">{errs[f.name]}</div>}
          </div>))}
      </form>
    </Modal>
  );
}
