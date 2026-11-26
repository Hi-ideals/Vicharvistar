import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errMsg } from '../services/api';
import { useAuth } from '../store/AuthContext';
import { Modal, Pager, toast, toastErr } from './ui';

const KIND_LABEL = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', manual: 'Manual', 'pre-restore': 'Safety copy' };
const KIND_CLASS = { daily: 'primary', weekly: 'info', monthly: 'success', manual: 'secondary', 'pre-restore': 'warning' };
const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const when = (iso, tz) => new Date(iso).toLocaleString('en-IN', { timeZone: tz, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

export default function Backups() {
  const [bpg, setBpg] = useState(1); const [bsize, setBsize] = useState(10);
  const qc = useQueryClient(); const { user } = useAuth(); const isSuper = user && user.role === 'super_admin';
  const { data, isLoading } = useQuery({ queryKey: ['backups'], queryFn: () => api.get('/admin/backups').then((r) => r.data), refetchInterval: (q) => (q.state.data && q.state.data.running ? 3000 : false) });
  const [form, setForm] = useState(null); const [withUploads, setWithUploads] = useState(false); const [restoreItem, setRestoreItem] = useState(null); const [confirm, setConfirm] = useState('');
  if (data && !form) setForm(data.settings);
  const refresh = () => qc.invalidateQueries({ queryKey: ['backups'] });

  const save = useMutation({ mutationFn: () => api.put('/admin/backups/settings', form).then((r) => r.data), onSuccess: (r) => { setForm(r.settings); toast('Backup schedule saved'); refresh(); }, onError: toastErr });
  const run = useMutation({ mutationFn: () => api.post('/admin/backups/run', { include_uploads: withUploads }), onSuccess: () => { toast('Backup created'); refresh(); }, onError: toastErr });
  const del = useMutation({ mutationFn: (i) => api.delete(`/admin/backups/file/${i.kind}/${i.name}`), onSuccess: () => { toast('Backup deleted'); refresh(); }, onError: toastErr });
  const restore = useMutation({
    mutationFn: (i) => api.post(`/admin/backups/restore/${i.kind}/${i.name}`, { confirm }).then((r) => r.data),
    onSuccess: (r) => { toast(r.message || 'Restored'); setRestoreItem(null); setConfirm(''); qc.invalidateQueries(); }, onError: toastErr,
  });
  const download = async (i) => {
    try { const r = await api.get(`/admin/backups/file/${i.kind}/${i.name}`, { responseType: 'blob' }); const a = document.createElement('a'); a.href = URL.createObjectURL(r.data); a.download = i.name; a.click(); URL.revokeObjectURL(a.href); } catch (e) { toast(errMsg(e), 'err'); }
  };
  if (isLoading || !form) return <div>Loading…</div>;
  const set = (k, v) => setForm({ ...form, [k]: v });
  const sw = (k, label, id = k) => (<div className="form-check form-switch"><input className="form-check-input" type="checkbox" id={id} checked={form[k] === '1'} onChange={(e) => set(k, e.target.checked ? '1' : '0')} /><label className="form-check-label" htmlFor={id}>{label}</label></div>);
  const keep = (k) => (<div className="d-flex align-items-center gap-2 small text-muted">keep last <input type="number" min={1} max={365} className="form-control form-control-sm" style={{ width: 74 }} value={form[k]} onChange={(e) => set(k, e.target.value)} /> copies</div>);
  const last = data.last_run;

  return (<>
    <div className="d-flex align-items-center mb-3 flex-wrap gap-2"><h4 className="m-0 me-auto">Backups</h4>
      <div className="form-check m-0"><input className="form-check-input" type="checkbox" id="wu" checked={withUploads} onChange={(e) => setWithUploads(e.target.checked)} /><label className="form-check-label small" htmlFor="wu">include uploaded images/videos</label></div>
      <button className="btn btn-danger" disabled={run.isPending || data.running} onClick={() => run.mutate()}>{run.isPending || data.running ? 'Backing up…' : '⬇ Back up now'}</button></div>

    <div className="row g-3 mb-3">
      <div className="col-md-4"><div className="panel h-100 stat-3d"><div className="small text-muted">Last backup</div><div className="fs-5 fw-bold">{last ? when(last.at, data.timezone) : '—'}</div><div className="small text-muted">{last ? `${KIND_LABEL[last.kind]} · ${last.files.map((f) => size(f.size)).join(' + ')}` : 'No backup has run since the server started'}</div>{data.last_error && <div className="small text-danger mt-1">Last error: {data.last_error.message}</div>}</div></div>
      <div className="col-md-4"><div className="panel h-100 stat-3d"><div className="small text-muted">Next automatic backup</div><div className="fs-5 fw-bold">{data.next_time ? `Daily at ${data.next_time}` : 'Automatic backups are off'}</div><div className="small text-muted">Time zone: {data.timezone}. If the server was off at that time, it runs when it starts again.</div></div></div>
      <div className="col-md-4"><div className="panel h-100 stat-3d"><div className="small text-muted">Stored backups</div><div className="fs-5 fw-bold">{data.items.length} files · {size(data.total_size)}</div><div className="small text-muted text-break">Folder: {data.storage_path}</div></div></div>
    </div>

    <div className="panel mb-3"><h5>Automatic schedule</h5>
      <div className="row g-3 align-items-start">
        <div className="col-lg-3">{sw('backup_enabled', 'Automatic backups on')}<div className="mt-3"><label className="form-label small fw-semibold mb-1">Run at (24-hour, {data.timezone})</label><input type="time" className="form-control" style={{ maxWidth: 150 }} value={form.backup_time} onChange={(e) => set('backup_time', e.target.value)} /></div></div>
        <div className="col-lg-3">{sw('backup_daily', 'Daily backup')}{keep('backup_keep_daily')}</div>
        <div className="col-lg-3">{sw('backup_weekly', 'Weekly backup (every 7 days)')}{keep('backup_keep_weekly')}</div>
        <div className="col-lg-3">{sw('backup_monthly', 'Monthly backup (once a month)')}{keep('backup_keep_monthly')}</div>
      </div>
      <hr />{sw('backup_include_uploads', 'Also back up uploaded images & videos in automatic backups (larger files)')}
      <div className="mt-3"><button className="btn btn-dark" disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save schedule'}</button></div>
    </div>

    <div className="panel p-0"><div className="p-3 pb-0"><h5 className="mb-0">Backup files</h5></div>
      <div className="table-responsive"><table className="table align-middle mb-0"><thead><tr><th>Type</th><th>Contents</th><th>Created</th><th>Size</th><th /></tr></thead><tbody>
        {data.items.length === 0 && <tr><td colSpan={5} className="text-center text-muted py-4">No backups yet. Click “Back up now”.</td></tr>}
        {data.items.slice((Math.min(bpg, Math.max(1, Math.ceil(data.items.length / bsize))) - 1) * bsize).slice(0, bsize).map((i) => <tr key={`${i.kind}/${i.name}`}>
          <td><span className={`badge bg-${KIND_CLASS[i.kind]}`}>{KIND_LABEL[i.kind]}</span></td><td>{i.type === 'database' ? '🗄 Database' : '🖼 Uploads (zip)'}</td><td>{when(i.created_at, data.timezone)}</td><td>{size(i.size)}</td>
          <td className="text-end text-nowrap"><button className="btn btn-sm btn-outline-secondary me-1" onClick={() => download(i)}>Download</button>
            {i.type === 'database' && isSuper && <button className="btn btn-sm btn-outline-warning me-1" onClick={() => { setRestoreItem(i); setConfirm(''); }}>Restore</button>}
            <button className="btn btn-sm btn-outline-danger" onClick={() => window.confirm(`Delete ${i.name}?`) && del.mutate(i)}>Delete</button></td></tr>)}
      </tbody></table></div>
      <div className="px-3 pb-3"><Pager meta={{ page: Math.min(bpg, Math.max(1, Math.ceil(data.items.length / bsize))), pages: Math.max(1, Math.ceil(data.items.length / bsize)), total: data.items.length, limit: bsize }} onChange={setBpg} onLimit={(n) => { setBsize(n); setBpg(1); }} /></div></div>
    <p className="small text-muted mt-2">Download backups regularly and keep a copy off this server. Restoring replaces all current content with the backup’s content; a safety copy of the current data is made first. Uploaded-files zips are restored by unzipping into the <code>backend/uploads</code> folder.</p>

    {restoreItem && <Modal title="Restore database" onClose={() => setRestoreItem(null)} footer={<><button className="btn btn-light" onClick={() => setRestoreItem(null)}>Cancel</button><button className="btn btn-danger" disabled={confirm !== 'RESTORE' || restore.isPending} onClick={() => restore.mutate(restoreItem)}>{restore.isPending ? 'Restoring…' : 'Restore now'}</button></>}>
      <div className="alert alert-warning">This replaces <b>all current articles, settings and users</b> with the data from <b>{when(restoreItem.created_at, data.timezone)}</b> ({KIND_LABEL[restoreItem.kind]}). Anything added after that time will be lost. A safety copy is made first.</div>
      <label className="form-label fw-semibold">Type <code>RESTORE</code> to confirm</label><input className="form-control" autoFocus value={confirm} onChange={(e) => setConfirm(e.target.value)} />
    </Modal>}
  </>);
}
