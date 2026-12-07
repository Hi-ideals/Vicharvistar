import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { mediaUrl } from '../services/api';
import { useAuth } from '../store/AuthContext';
import { Confirm, Field, Modal, Pager, toast, toastErr, UploadBar, useUpload, BulkBar, SelectAll, runBulk, useSelection } from './ui';

function CropDialog({ media, onClose, onDone }) {
  const imgRef = useRef(null); const [rect, setRect] = useState(null); const [drag, setDrag] = useState(null); const [busy, setBusy] = useState(false);
  const pos = (e) => { const b = imgRef.current.getBoundingClientRect(); return { x: Math.min(Math.max(e.clientX - b.left, 0), b.width), y: Math.min(Math.max(e.clientY - b.top, 0), b.height) }; };
  const down = (e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); const p = pos(e); setDrag(p); setRect({ x: p.x, y: p.y, w: 0, h: 0 }); };
  const move = (e) => { if (!drag) return; const p = pos(e); setRect({ x: Math.min(drag.x, p.x), y: Math.min(drag.y, p.y), w: Math.abs(p.x - drag.x), h: Math.abs(p.y - drag.y) }); };
  const apply = async () => {
    const el = imgRef.current; const sx = media.width / el.clientWidth; const sy = media.height / el.clientHeight; setBusy(true);
    try {
      const r = await api.post(`/admin/media/${media.id}/crop`, { x: Math.round(rect.x * sx), y: Math.round(rect.y * sy), width: Math.max(1, Math.round(rect.w * sx)), height: Math.max(1, Math.round(rect.h * sy)) });
      toast('Cropped copy saved to the library'); onDone(r.data.data);
    } catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  return (
    <Modal wide title="Crop image — drag on the image to select an area" onClose={onClose} footer={<><button className="btn btn-light" onClick={onClose}>Cancel</button><button className="btn btn-danger" disabled={busy || !rect || rect.w < 8 || rect.h < 8} onClick={apply}>{busy ? 'Saving…' : 'Save cropped copy'}</button></>}>
      <div className="text-center"><div className="crop-stage" onPointerDown={down} onPointerMove={move} onPointerUp={() => setDrag(null)}>
        <img ref={imgRef} src={mediaUrl(media.url)} alt="" draggable={false} />
        {rect && <div className="crop-rect" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }} />}
      </div></div>
      <p className="small text-muted mt-2 mb-0">The original stays untouched; the crop is saved as a new image (WebP).</p>
    </Modal>
  );
}

export default function MediaLibrary() {
  const { can } = useAuth(); const qc = useQueryClient();
  const [q, setQ] = useState(''); const [type, setType] = useState(''); const [folder, setFolder] = useState(''); const [page, setPage] = useState(1); const [limit, setLimit] = useState(30);
  const [sel, setSel] = useState(null); const [del, setDel] = useState(null); const [crop, setCrop] = useState(null); const [over, setOver] = useState(false); const fileRef = useRef(null); const [newFolder, setNewFolder] = useState('');
  const params = { q: q || undefined, type: type || undefined, folder_id: folder || undefined, page, limit };
  const { data } = useQuery({ queryKey: ['media', params], queryFn: () => api.get('/admin/media', { params }).then((r) => r.data), placeholderData: (p) => p });
  const folders = useQuery({ queryKey: ['media-folders'], queryFn: () => api.get('/admin/media-folders').then((r) => r.data.data) });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['media'] }); qc.invalidateQueries({ queryKey: ['media-folders'] }); qc.invalidateQueries({ queryKey: ['media-pick'] }); };
  const [upload, busy, prog] = useUpload(refresh);
  const S = useSelection(data && data.data); const [bulkDel, setBulkDel] = useState(false);
  const doBulkDelete = async () => { setBulkDel(false); await runBulk(S.sel, (id) => api.delete(`/admin/media/${id}`), 'deleted'); S.clear(); refresh(); };
  const save = useMutation({ mutationFn: (m) => api.put(`/admin/media/${m.id}`, { alt_text: m.alt_text || null, caption: m.caption || null, folder_id: m.folder_id || null }), onSuccess: () => { toast('Saved'); refresh(); setSel(null); }, onError: toastErr });
  const remove = useMutation({ mutationFn: (id) => api.delete(`/admin/media/${id}`), onSuccess: () => { toast('Deleted'); refresh(); setDel(null); setSel(null); }, onError: toastErr });
  const addFolder = async () => { if (!newFolder.trim()) return; try { await api.post('/admin/media-folders', { name: newFolder.trim() }); setNewFolder(''); refresh(); } catch (e) { toastErr(e); } };
  return (
    <>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <h4 className="m-0 me-auto">Media library</h4>
        <input className="form-control" style={{ maxWidth: 240 }} placeholder="Search name, alt, caption…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select className="form-select" style={{ maxWidth: 130 }} value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="">All types</option><option value="image">Images</option><option value="video">Videos</option></select>
        <select className="form-select" style={{ maxWidth: 190 }} value={folder} onChange={(e) => { setFolder(e.target.value); setPage(1); }}><option value="">All folders</option><option value="none">Unfiled</option>{(folders.data || []).map((f) => <option key={f.id} value={f.id}>{f.name} ({f.item_count})</option>)}</select>
        {can('create') && <button className="btn btn-danger" disabled={busy} onClick={() => fileRef.current.click()}>{busy ? 'Uploading…' : '⬆ Upload files'}</button>}
        <input ref={fileRef} hidden type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={(e) => { upload(e.target.files, { folder_id: folder && folder !== 'none' ? folder : undefined }); e.target.value = ''; }} />
      </div>
      <div className="d-flex gap-2 mb-3"><input className="form-control" style={{ maxWidth: 220 }} placeholder="New folder name" value={newFolder} onChange={(e) => setNewFolder(e.target.value)} /><button className="btn btn-outline-secondary" onClick={addFolder}>+ Folder</button>
        {folder && folder !== 'none' && can('delete') && <button className="btn btn-outline-danger" onClick={async () => { try { await api.delete(`/admin/media-folders/${folder}`); setFolder(''); refresh(); } catch (e) { toastErr(e); } }}>Delete this folder</button>}</div>
      <UploadBar prog={prog} />
      {can('create') && <div className={`dropzone mb-3 ${over ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files, { folder_id: folder && folder !== 'none' ? folder : undefined }); }}>Drag & drop images or videos here. Images are compressed and converted to WebP automatically; video thumbnails are generated.</div>}
      {can('delete') && data && data.data.length > 0 && <div className="d-flex align-items-center gap-2 mb-2 small"><label className="d-flex align-items-center gap-2 m-0" style={{ cursor: 'pointer' }}><SelectAll s={S} /> Select all on this page</label></div>}
      {can('delete') && <BulkBar s={S}><button className="btn btn-sm btn-outline-danger" onClick={() => setBulkDel(true)}>Delete selected</button></BulkBar>}
      <div className="mgrid">{(data ? data.data : []).map((m) => <div key={m.id} className={`mitem ${S.has(m.id) ? 'msel' : ''}`} role="button" tabIndex={0} onClick={() => setSel({ ...m })} onKeyDown={(e) => e.key === 'Enter' && setSel({ ...m })}>{can('delete') && <input type="checkbox" className="form-check-input bulk-cb mcb" aria-label="Select file" checked={S.has(m.id)} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onChange={() => S.toggle(m.id)} />}{m.type === 'video' && <span className="vid">VIDEO</span>}<img src={mediaUrl(m.thumb_url || m.url)} alt={m.alt_text || ''} loading="lazy" /><div className="cap">{m.original_name}</div></div>)}</div>
      {data && !data.data.length && <p className="text-center text-muted my-5">No media found.</p>}
      <Pager meta={data && data.meta} onChange={setPage} onLimit={(n) => { setLimit(n); setPage(1); }} sizes={[12, 30, 60, 100]} />
      {sel && <Modal wide title="Media details" onClose={() => setSel(null)} footer={<>{can('delete') && <button className="btn btn-outline-danger me-auto" onClick={() => setDel(sel)}>Delete</button>}<button className="btn btn-light" onClick={() => setSel(null)}>Close</button>{can('update') && <button className="btn btn-danger" onClick={() => save.mutate(sel)}>Save</button>}</>}>
        <div className="row g-3"><div className="col-md-6 text-center">{sel.type === 'image' ? <img src={mediaUrl(sel.url)} alt="" style={{ maxWidth: '100%', maxHeight: 340 }} /> : <video controls src={mediaUrl(sel.url)} style={{ maxWidth: '100%', maxHeight: 340 }} />}
          {sel.type === 'image' && can('create') && <div><button className="btn btn-sm btn-outline-secondary mt-2" onClick={() => setCrop(sel)}>✂ Crop</button></div>}</div>
          <div className="col-md-6"><div className="small text-muted mb-2">{sel.original_name} · {sel.mime} · {(sel.size_bytes / 1024).toFixed(0)} KB{sel.width ? ` · ${sel.width}×${sel.height}` : ''}</div>
            <Field label="URL"><input className="form-control form-control-sm" readOnly value={sel.url} onFocus={(e) => e.target.select()} /></Field>
            <Field label="Alt text"><input className="form-control kn-input" value={sel.alt_text || ''} onChange={(e) => setSel({ ...sel, alt_text: e.target.value })} /></Field>
            <Field label="Caption"><input className="form-control kn-input" value={sel.caption || ''} onChange={(e) => setSel({ ...sel, caption: e.target.value })} /></Field>
            <Field label="Folder"><select className="form-select" value={sel.folder_id || ''} onChange={(e) => setSel({ ...sel, folder_id: e.target.value ? Number(e.target.value) : null })}><option value="">Unfiled</option>{(folders.data || []).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field></div></div>
      </Modal>}
      {crop && <CropDialog media={crop} onClose={() => setCrop(null)} onDone={() => { setCrop(null); setSel(null); refresh(); }} />}
      {bulkDel && <Confirm text={`Delete ${S.count} selected file(s) permanently? Articles using them will lose the image.`} onNo={() => setBulkDel(false)} onYes={doBulkDelete} />}
      {del && <Confirm text="Delete this file permanently? Articles using it will lose the image." onNo={() => setDel(null)} onYes={() => remove.mutate(del.id)} />}
    </>
  );
}
