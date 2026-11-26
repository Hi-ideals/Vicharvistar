import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { mediaUrl } from '../services/api';
import { useAuth } from '../store/AuthContext';
import CrudPage from './CrudPage';
import { Confirm, MediaPicker, Modal, toast, toastErr } from './ui';

const cfg = {
  title: 'Photo galleries', singular: 'gallery', endpoint: 'galleries', write: 'publish', nameKey: 'title_en',
  columns: [{ label: 'Cover', render: (r) => (r.cover_image ? <img className="thumb-sm" src={mediaUrl(r.cover_image)} alt="" /> : '—') }, { label: 'Title (ಕನ್ನಡ)', key: 'title_kn' }, { label: 'Title (English)', key: 'title_en' }, { label: 'Event date', render: (r) => r.event_date || '—' }, { label: 'Published', render: (r) => (r.is_published ? <span className="badge bg-success">Yes</span> : <span className="badge bg-secondary">No</span>) }],
  fields: [
    { name: 'title_kn', label: 'Title (ಕನ್ನಡ)', required: true, kn: true, half: true }, { name: 'title_en', label: 'Title (English)', required: true, half: true },
    { name: 'slug', label: 'URL slug', half: true, hint: 'Blank = auto' }, { name: 'event_date', label: 'Event date (YYYY-MM-DD)', half: true },
    { name: 'description_kn', label: 'Description (ಕನ್ನಡ)', type: 'textarea', kn: true }, { name: 'description_en', label: 'Description (English)', type: 'textarea' },
    { name: 'cover_image', label: 'Cover image', type: 'image', hint: 'Defaults to the first photo added' }, { name: 'is_published', label: 'Published', type: 'bool' },
  ],
  extraActions: (row) => <ManageImagesButton row={row} />,
};

function ManageImagesButton({ row }) {
  const [open, setOpen] = useState(false);
  return <><button className="btn btn-sm btn-outline-dark me-1" onClick={() => setOpen(true)}>Photos</button>{open && <ImagesModal gallery={row} onClose={() => setOpen(false)} />}</>;
}

function ImagesModal({ gallery, onClose }) {
  const qc = useQueryClient(); const { can } = useAuth(); const [pick, setPick] = useState(false); const [del, setDel] = useState(null);
  const { data } = useQuery({ queryKey: ['gallery', gallery.id], queryFn: () => api.get(`/admin/galleries/${gallery.id}`).then((r) => r.data.data) });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['gallery', gallery.id] }); qc.invalidateQueries({ queryKey: ['crud', 'galleries'] }); };
  const add = async (items) => { try { await api.post(`/admin/galleries/${gallery.id}/images`, { images: items.map((m) => ({ media_id: m.id, caption_kn: m.caption, caption_en: m.caption })) }); toast('Photos added'); refresh(); } catch (e) { toastErr(e); } setPick(false); };
  const saveCap = async (img) => { try { await api.put(`/admin/gallery-images/${img.id}`, { caption_kn: img.caption_kn, caption_en: img.caption_en, sort_order: img.sort_order }); toast('Saved'); refresh(); } catch (e) { toastErr(e); } };
  const remove = useMutation({ mutationFn: (id) => api.delete(`/admin/gallery-images/${id}`), onSuccess: () => { toast('Removed'); refresh(); setDel(null); }, onError: toastErr });
  const [local, setLocal] = useState({});
  const imgs = (data ? data.images : []).map((i) => ({ ...i, ...(local[i.id] || {}) }));
  return (
    <Modal wide title={`Photos — ${gallery.title_en}`} onClose={onClose} footer={<button className="btn btn-light" onClick={onClose}>Close</button>}>
      {can('publish') && <button className="btn btn-danger mb-3" onClick={() => setPick(true)}>+ Add photos from library</button>}
      <div className="row g-3">{imgs.map((i) => (
        <div key={i.id} className="col-md-6"><div className="border rounded p-2 d-flex gap-2"><img src={mediaUrl(i.image_url)} alt="" style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 6 }} />
          <div className="flex-grow-1"><input className="form-control form-control-sm mb-1 kn-input" placeholder="Caption (ಕನ್ನಡ)" value={i.caption_kn || ''} onChange={(e) => setLocal({ ...local, [i.id]: { ...i, caption_kn: e.target.value } })} />
            <input className="form-control form-control-sm mb-1" placeholder="Caption (English)" value={i.caption_en || ''} onChange={(e) => setLocal({ ...local, [i.id]: { ...i, caption_en: e.target.value } })} />
            <div className="d-flex gap-1 align-items-center"><input type="number" className="form-control form-control-sm" style={{ width: 70 }} title="Order" value={i.sort_order} onChange={(e) => setLocal({ ...local, [i.id]: { ...i, sort_order: Number(e.target.value) } })} /><button className="btn btn-sm btn-outline-primary" onClick={() => saveCap(i)}>Save</button><button className="btn btn-sm btn-outline-danger" onClick={() => setDel(i)}>Remove</button></div></div></div></div>))}</div>
      {data && !imgs.length && <p className="text-muted text-center">No photos yet.</p>}
      {pick && <MediaPicker type="image" multiple onClose={() => setPick(false)} onSelect={add} />}
      {del && <Confirm text="Remove this photo from the gallery?" onNo={() => setDel(null)} onYes={() => remove.mutate(del.id)} />}
    </Modal>
  );
}

export default function Galleries() { return <CrudPage cfg={cfg} />; }
