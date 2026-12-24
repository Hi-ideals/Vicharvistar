import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errMsg, mediaUrl } from '../services/api';
import { fmtDateTime } from '../utils/i18n';

/* ---------- toasts ---------- */
export const toast = (msg, type = 'ok') => window.dispatchEvent(new CustomEvent('admin-toast', { detail: { msg, type, id: Math.random() } }));
export const toastErr = (e) => toast(errMsg(e), 'err');
export function Toaster() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const h = (e) => { setItems((l) => [...l, e.detail]); setTimeout(() => setItems((l) => l.filter((x) => x.id !== e.detail.id)), 4500); };
    window.addEventListener('admin-toast', h); return () => window.removeEventListener('admin-toast', h);
  }, []);
  return <div className="toasts" role="status" aria-live="polite">{items.map((i) => <div key={i.id} className={`toast-i ${i.type === 'err' ? 'err' : ''}`}>{i.msg}</div>)}</div>;
}

/* ---------- modal ---------- */
export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal-card ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mh"><h5 className="m-0">{title}</h5><button className="btn-close" onClick={onClose} aria-label="Close" /></div>
        <div className="mb">{children}</div>
        {footer && <div className="mf">{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ text, onYes, onNo, danger = true }) {
  return <Modal title="Please confirm" onClose={onNo} footer={<><button className="btn btn-light" onClick={onNo}>Cancel</button><button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onYes}>Confirm</button></>}><p className="m-0">{text}</p></Modal>;
}

export const StatusBadge = ({ s }) => <span className={`st ${s}`}>{s}</span>;

const SIZES = [10, 25, 50, 100];
const pageList = (cur, last) => {
  const set = new Set([1, last, cur, cur - 1, cur + 1, cur - 2, cur + 2].filter((n) => n >= 1 && n <= last));
  const arr = [...set].sort((x, y) => x - y); const out = [];
  arr.forEach((n, i) => { if (i && n - arr[i - 1] > 1) out.push(`gap${n}`); out.push(n); });
  return out;
};
/** Table footer: "Showing a–b of N", rows-per-page, first/prev/numbers/next/last. */
export function Pager({ meta, onChange, onLimit, sizes = SIZES }) {
  if (!meta) return null;
  const { page, pages, total } = meta; const limit = meta.limit || 25;
  const from = total ? (page - 1) * limit + 1 : 0; const to = Math.min(total, page * limit);
  return (
    <div className="adm-pager d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
      <div className="d-flex align-items-center gap-2 small text-muted">
        <span>{total ? `Showing ${from}–${to} of ${total.toLocaleString('en-IN')}` : '0 total'}</span>
        {onLimit && <label className="d-flex align-items-center gap-1 ms-2">Rows<select className="form-select form-select-sm" style={{ width: 'auto' }} value={limit} onChange={(e) => onLimit(Number(e.target.value))}>{[...new Set([...sizes, limit])].sort((x, y) => x - y).map((n) => <option key={n} value={n}>{n}</option>)}</select></label>}
      </div>
      {pages > 1 && (
        <nav aria-label="Pagination"><ul className="pagination pagination-sm mb-0">
          <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}><button className="page-link" onClick={() => onChange(1)} aria-label="First page">«</button></li>
          <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}><button className="page-link" onClick={() => onChange(page - 1)}>‹ Prev</button></li>
          {pageList(page, pages).map((n) => (typeof n === 'string'
            ? <li key={n} className="page-item disabled"><span className="page-link">…</span></li>
            : <li key={n} className={`page-item ${n === page ? 'active' : ''}`}><button className="page-link" aria-current={n === page ? 'page' : undefined} onClick={() => onChange(n)}>{n}</button></li>))}
          <li className={`page-item ${page >= pages ? 'disabled' : ''}`}><button className="page-link" onClick={() => onChange(page + 1)}>Next ›</button></li>
          <li className={`page-item ${page >= pages ? 'disabled' : ''}`}><button className="page-link" onClick={() => onChange(pages)} aria-label="Last page">»</button></li>
        </ul></nav>
      )}
    </div>
  );
}

/* ---------- media library picker ---------- */
export function useUpload(onDone) {
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(null); // { pct, count, size, done }
  const upload = useCallback(async (files, extra = {}) => {
    if (!files || !files.length) return;
    const list = [...files]; const size = list.reduce((a, f) => a + f.size, 0);
    setBusy(true); setProg({ pct: 0, count: list.length, size, done: false, names: list.map((f) => f.name) });
    try {
      const fd = new FormData(); list.forEach((f) => fd.append('files', f)); Object.entries(extra).forEach(([k, v]) => v != null && fd.append(k, v));
      const r = await api.post('/admin/media/upload', fd, { timeout: 600000, onUploadProgress: (e) => { const total = e.total || size; setProg((p) => ({ ...(p || {}), pct: Math.min(100, Math.round((e.loaded / total) * 100)), done: e.loaded >= total })); } });
      setProg((p) => ({ ...(p || {}), pct: 100, done: true, ok: true }));
      if (r.data.errors && r.data.errors.length) toast(r.data.errors.map((e) => `${e.file}: ${e.error}`).join('; '), 'err');
      if (r.data.data.length) { toast(`${r.data.data.length} file(s) uploaded`); onDone && onDone(r.data.data); }
      await new Promise((res) => setTimeout(res, 900));
    } catch (e) { toastErr(e); } finally { setBusy(false); setProg(null); }
  }, [onDone]);
  return [upload, busy, prog];
}

const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
export function UploadBar({ prog }) {
  if (!prog) return null;
  const processing = prog.done && !prog.ok;
  return (
    <div className="upbar" role="progressbar" aria-valuenow={prog.pct} aria-valuemin="0" aria-valuemax="100">
      <div className="upbar-top"><span><b>{prog.ok ? '✓ Upload complete' : processing ? 'Processing images…' : 'Uploading…'}</b> {prog.count} file{prog.count > 1 ? 's' : ''} · {fmtSize(prog.size)}</span><b>{prog.ok ? 100 : prog.pct}%</b></div>
      <div className="upbar-track"><div className={`upbar-fill ${processing ? 'busy' : ''} ${prog.ok ? 'ok' : ''}`} style={{ width: `${prog.ok ? 100 : prog.pct}%` }} /></div>
      {prog.names && <div className="upbar-names">{prog.names.slice(0, 3).join(', ')}{prog.names.length > 3 ? ` +${prog.names.length - 3} more` : ''}</div>}
    </div>
  );
}

/* ---------- multi-select for tables ---------- */
export function useSelection(rows) {
  const [sel, setSel] = useState([]);
  const ids = (rows || []).map((r) => r.id);
  const valid = sel.filter((i) => ids.includes(i));
  const allChecked = ids.length > 0 && valid.length === ids.length;
  return {
    sel: valid, count: valid.length, allChecked, some: valid.length > 0 && !allChecked,
    has: (id) => valid.includes(id),
    toggle: (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
    toggleAll: () => setSel(allChecked ? [] : ids),
    clear: () => setSel([]),
  };
}
export function SelectAll({ s }) {
  return <input type="checkbox" className="form-check-input bulk-cb" aria-label="Select all" checked={s.allChecked} ref={(el) => { if (el) el.indeterminate = s.some; }} onChange={s.toggleAll} />;
}
export function RowCheck({ s, id }) {
  return <input type="checkbox" className="form-check-input bulk-cb" aria-label="Select row" checked={s.has(id)} onChange={() => s.toggle(id)} />;
}
// Runs one request per selected id; reports how many worked.
export async function runBulk(ids, fn, label) {
  const res = await Promise.allSettled(ids.map((id) => fn(id)));
  const ok = res.filter((r) => r.status === 'fulfilled').length; const bad = res.length - ok;
  if (ok) toast(`${ok} ${label}`);
  if (bad) toast(`${bad} failed${res.find((r) => r.status === 'rejected')?.reason?.response?.data?.error ? ': ' + res.find((r) => r.status === 'rejected').reason.response.data.error : ''}`, 'err');
  return ok;
}
export function BulkBar({ s, children }) {
  if (!s.count) return null;
  return (
    <div className="bulkbar" role="toolbar" aria-label="Bulk actions">
      <b>{s.count} selected</b>
      <span className="bulk-acts">{children}</span>
      <button type="button" className="btn btn-sm btn-link ms-auto" onClick={s.clear}>Clear</button>
    </div>
  );
}

export function MediaPicker({ onClose, onSelect, type, multiple = false }) {
  const [q, setQ] = useState(''); const [page, setPage] = useState(1); const [sel, setSel] = useState([]); const [t, setT] = useState(type || '');
  const qc = useQueryClient(); const [over, setOver] = useState(false); const fileRef = useRef(null);
  const { data } = useQuery({ queryKey: ['media-pick', q, page, t], queryFn: () => api.get('/admin/media', { params: { q: q || undefined, page, limit: 18, type: t || undefined } }).then((r) => r.data) });
  const [upload, busy, prog] = useUpload((rows) => { qc.invalidateQueries({ queryKey: ['media-pick'] }); setSel(multiple ? rows : [rows[0]]); });
  const toggle = (m) => setSel((s) => (multiple ? (s.find((x) => x.id === m.id) ? s.filter((x) => x.id !== m.id) : [...s, m]) : [m]));
  return (
    <Modal wide title="Media library" onClose={onClose} footer={<><span className="me-auto small text-muted">{sel.length} selected</span><button className="btn btn-light" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!sel.length} onClick={() => onSelect(multiple ? sel : sel[0])}>Use selected</button></>}>
      <div className="d-flex gap-2 mb-3 flex-wrap">
        <input className="form-control" style={{ maxWidth: 260 }} placeholder="Search name, alt text, caption…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        {!type && <select className="form-select" style={{ maxWidth: 140 }} value={t} onChange={(e) => { setT(e.target.value); setPage(1); }}><option value="">All</option><option value="image">Images</option><option value="video">Videos</option></select>}
        <button className="btn btn-outline-primary ms-auto" disabled={busy} onClick={() => fileRef.current.click()}>{busy ? 'Uploading…' : '⬆ Upload'}</button>
        <input ref={fileRef} type="file" hidden multiple accept={type === 'video' ? 'video/*' : type === 'image' ? 'image/*' : 'image/*,video/*'} onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
      </div>
      <UploadBar prog={prog} />
      <div className={`dropzone mb-3 ${over ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}>Drag & drop files here</div>
      <div className="mgrid">{(data ? data.data : []).map((m) => (
        <div key={m.id} className={`mitem ${sel.find((x) => x.id === m.id) ? 'sel' : ''}`} onClick={() => toggle(m)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && toggle(m)}>
          {m.type === 'video' && <span className="vid">VIDEO</span>}<img src={mediaUrl(m.thumb_url || m.url)} alt={m.alt_text || ''} loading="lazy" /><div className="cap">{m.original_name}</div>
        </div>))}</div>
      {data && !data.data.length && <p className="text-muted text-center my-4">No media yet — upload your first file.</p>}
      <Pager meta={data && data.meta} onChange={setPage} />
    </Modal>
  );
}

// Preview for an image, a YouTube link (its thumbnail) or an uploaded video (first frame).
const YT_RE = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/;
function FieldPreview({ value }) {
  const st = { width: 84, height: 60, objectFit: 'cover' };
  const yt = String(value).match(YT_RE);
  if (yt) return <img className="thumb-sm" style={st} src={`https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`} alt="" />;
  if (/\.(mp4|webm|mov)(\?|$)/i.test(value)) return <video className="thumb-sm" style={st} src={`${mediaUrl(value)}#t=0.5`} muted preload="metadata" playsInline />;
  return <img className="thumb-sm" style={st} src={mediaUrl(value)} alt="" />;
}

// Shows the recommended / minimum size and checks the chosen image's real width × height.
function SizeNote({ value, rec, min }) {
  const [dim, setDim] = useState(null);
  useEffect(() => {
    setDim(null);
    if (!value || /\.(mp4|webm|mov)(\?|$)/i.test(value)) return undefined;
    let alive = true; const img = new Image();
    img.onload = () => { if (alive) setDim({ w: img.naturalWidth, h: img.naturalHeight }); };
    img.onerror = () => { if (alive) setDim({ err: true }); };
    img.src = mediaUrl(value);
    return () => { alive = false; };
  }, [value]);
  const small = dim && !dim.err && (dim.w < min[0] || dim.h < min[1]);
  return (
    <div className="form-text">
      <div>📐 Recommended: <b>{rec[0]} × {rec[1]} px</b> (landscape 16:9) · Minimum: <b>{min[0]} × {min[1]} px</b> · JPG / PNG / WebP</div>
      {dim && !dim.err && <div style={{ color: small ? '#b45309' : '#15803d', fontWeight: 600 }}>
        {small ? '⚠' : '✓'} This image: {dim.w} × {dim.h} px{small ? ' – smaller than the minimum, it may look blurry' : ''}</div>}
    </div>
  );
}

export function ImageField({ label, value, onChange, hint, type = 'image', sizeNote }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-3">
      {label && <label className="form-label fw-semibold">{label}</label>}
      <div className="d-flex gap-2 align-items-start">
        {value ? <FieldPreview value={value} /> : <div className="thumb-sm d-flex align-items-center justify-content-center text-muted" style={{ width: 84, height: 60 }}>—</div>}
        <div className="flex-grow-1">
          <input className="form-control form-control-sm mb-1" placeholder="https://… or choose from library" value={value || ''} onChange={(e) => onChange(e.target.value)} />
          <button type="button" className="btn btn-sm btn-outline-secondary me-1" onClick={() => setOpen(true)}>Choose from library</button>
          {value && <button type="button" className="btn btn-sm btn-link text-danger" onClick={() => onChange('')}>Remove</button>}
          {hint && <div className="form-text">{hint}</div>}
          {sizeNote && type === 'image' && <SizeNote value={value} rec={sizeNote.rec} min={sizeNote.min} />}
        </div>
      </div>
      {open && <MediaPicker type={type} onClose={() => setOpen(false)} onSelect={(m) => { onChange(m.url, m); setOpen(false); }} />}
    </div>
  );
}

export const Field = ({ label, error, children, hint }) => (
  <div className="mb-3">{label && <label className="form-label fw-semibold mb-1">{label}</label>}{children}{hint && <div className="form-text">{hint}</div>}{error && <div className="text-danger small">{error}</div>}</div>
);

export function useList(key, url, params) {
  return useQuery({ queryKey: [key, params], queryFn: () => api.get(url, { params }).then((r) => r.data), placeholderData: (p) => p });
}
export const dt = (s) => fmtDateTime(s, 'en');
