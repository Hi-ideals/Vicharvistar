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

export function Pager({ meta, onChange }) {
  if (!meta || meta.pages <= 1) return <div className="small text-muted mt-2">{meta ? `${meta.total} total` : ''}</div>;
  return (
    <div className="d-flex justify-content-between align-items-center mt-3">
      <span className="small text-muted">{meta.total} total · page {meta.page}/{meta.pages}</span>
      <div className="btn-group btn-group-sm"><button className="btn btn-outline-secondary" disabled={meta.page <= 1} onClick={() => onChange(meta.page - 1)}>‹ Prev</button><button className="btn btn-outline-secondary" disabled={meta.page >= meta.pages} onClick={() => onChange(meta.page + 1)}>Next ›</button></div>
    </div>
  );
}

/* ---------- media library picker ---------- */
export function useUpload(onDone) {
  const [busy, setBusy] = useState(false);
  const upload = useCallback(async (files, extra = {}) => {
    if (!files || !files.length) return;
    setBusy(true);
    try {
      const fd = new FormData(); [...files].forEach((f) => fd.append('files', f)); Object.entries(extra).forEach(([k, v]) => v != null && fd.append(k, v));
      const r = await api.post('/admin/media/upload', fd, { timeout: 600000 });
      if (r.data.errors && r.data.errors.length) toast(r.data.errors.map((e) => `${e.file}: ${e.error}`).join('; '), 'err');
      if (r.data.data.length) { toast(`${r.data.data.length} file(s) uploaded`); onDone && onDone(r.data.data); }
    } catch (e) { toastErr(e); } finally { setBusy(false); }
  }, [onDone]);
  return [upload, busy];
}

export function MediaPicker({ onClose, onSelect, type, multiple = false }) {
  const [q, setQ] = useState(''); const [page, setPage] = useState(1); const [sel, setSel] = useState([]); const [t, setT] = useState(type || '');
  const qc = useQueryClient(); const [over, setOver] = useState(false); const fileRef = useRef(null);
  const { data } = useQuery({ queryKey: ['media-pick', q, page, t], queryFn: () => api.get('/admin/media', { params: { q: q || undefined, page, limit: 18, type: t || undefined } }).then((r) => r.data) });
  const [upload, busy] = useUpload((rows) => { qc.invalidateQueries({ queryKey: ['media-pick'] }); setSel(multiple ? rows : [rows[0]]); });
  const toggle = (m) => setSel((s) => (multiple ? (s.find((x) => x.id === m.id) ? s.filter((x) => x.id !== m.id) : [...s, m]) : [m]));
  return (
    <Modal wide title="Media library" onClose={onClose} footer={<><span className="me-auto small text-muted">{sel.length} selected</span><button className="btn btn-light" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!sel.length} onClick={() => onSelect(multiple ? sel : sel[0])}>Use selected</button></>}>
      <div className="d-flex gap-2 mb-3 flex-wrap">
        <input className="form-control" style={{ maxWidth: 260 }} placeholder="Search name, alt text, caption…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        {!type && <select className="form-select" style={{ maxWidth: 140 }} value={t} onChange={(e) => { setT(e.target.value); setPage(1); }}><option value="">All</option><option value="image">Images</option><option value="video">Videos</option></select>}
        <button className="btn btn-outline-primary ms-auto" disabled={busy} onClick={() => fileRef.current.click()}>{busy ? 'Uploading…' : '⬆ Upload'}</button>
        <input ref={fileRef} type="file" hidden multiple accept={type === 'video' ? 'video/*' : type === 'image' ? 'image/*' : 'image/*,video/*'} onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
      </div>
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

export function ImageField({ label, value, onChange, hint, type = 'image' }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-3">
      {label && <label className="form-label fw-semibold">{label}</label>}
      <div className="d-flex gap-2 align-items-start">
        {value ? <img className="thumb-sm" style={{ width: 84, height: 60 }} src={mediaUrl(value)} alt="" /> : <div className="thumb-sm d-flex align-items-center justify-content-center text-muted" style={{ width: 84, height: 60 }}>—</div>}
        <div className="flex-grow-1">
          <input className="form-control form-control-sm mb-1" placeholder="https://… or choose from library" value={value || ''} onChange={(e) => onChange(e.target.value)} />
          <button type="button" className="btn btn-sm btn-outline-secondary me-1" onClick={() => setOpen(true)}>Choose from library</button>
          {value && <button type="button" className="btn btn-sm btn-link text-danger" onClick={() => onChange('')}>Remove</button>}
          {hint && <div className="form-text">{hint}</div>}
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
