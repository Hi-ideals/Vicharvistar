import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api, { mediaUrl } from '../services/api';
import { useAuth } from '../store/AuthContext';
import { fromLocalInput, toLocalInput } from '../utils/i18n';
import RichEditor from './RichEditor';
import { makeSlug } from '../utils/translit';
import { ImageField, Modal, StatusBadge, toast, toastErr } from './ui';

const emptyTr = { title: '', subtitle: '', summary: '', content: '', meta_title: '', meta_description: '', meta_keywords: '' };
const blank = { slug: '', status: 'draft', category_id: '', district_id: '', reporter_id: '', featured_image: '', image_caption: '', image_credit: '', video_url: '', is_featured: false, is_breaking: false, is_trending: false, is_editors_pick: false, show_image_home: true, show_image_single: false, show_video_home: true, show_video_single: false, // new blogs: image/video on home/lists only by default
  priority: 0, allow_comments: true, published_at: '', scheduled_at: '', tags: '', category_ids: [], kn: emptyTr, en: emptyTr };

const fromApi = (n) => ({
  ...blank, ...Object.fromEntries(['slug', 'status', 'category_id', 'district_id', 'reporter_id', 'featured_image', 'image_caption', 'image_credit', 'video_url', 'priority'].map((k) => [k, n[k] ?? blank[k]])),
  ...Object.fromEntries(['is_featured', 'is_breaking', 'is_trending', 'is_editors_pick', 'allow_comments'].map((k) => [k, !!n[k]])),
  ...Object.fromEntries(['show_image_home', 'show_image_single', 'show_video_home', 'show_video_single'].map((k) => [k, n[k] === undefined || n[k] === null ? true : !!n[k]])),
  published_at: toLocalInput(n.published_at), scheduled_at: toLocalInput(n.scheduled_at), tags: (n.tags || []).join(', '), category_ids: n.category_ids || [],
  kn: { ...emptyTr, ...(n.translations.kn || {}) }, en: { ...emptyTr, ...(n.translations.en || {}) },
});

const trPayload = (t) => ({ title: t.title, subtitle: t.subtitle, summary: t.summary, content: t.content, meta_title: t.meta_title, meta_description: t.meta_description, meta_keywords: t.meta_keywords });

export default function NewsEditor() {
  const { id } = useParams(); const isNew = !id || id === 'new'; const nav = useNavigate(); const qc = useQueryClient(); const { can } = useAuth();
  const canPublish = can('publish') || can('approve'); const { user } = useAuth();
  const [tab, setTab] = useState('kn'); const [busy, setBusy] = useState(false); const [preview, setPreview] = useState(null); const [errs, setErrs] = useState({});
  const { register, handleSubmit, control, reset, watch, getValues, setValue } = useForm({ defaultValues: blank });
  const existing = useQuery({ queryKey: ['news-edit', id], enabled: !isNew, queryFn: () => api.get(`/admin/news/${id}`).then((r) => r.data.data), staleTime: 0 });
  const cats = useQuery({ queryKey: ['opts', 'categories'], queryFn: () => api.get('/admin/categories', { params: { limit: 200 } }).then((r) => r.data.data), staleTime: 60000 });
  const dists = useQuery({ queryKey: ['opts', 'districts'], queryFn: () => api.get('/admin/districts', { params: { limit: 200 } }).then((r) => r.data.data), staleTime: 60000 });
  const reps = useQuery({ queryKey: ['opts', 'reporters'], queryFn: () => api.get('/admin/reporters', { params: { limit: 100 } }).then((r) => r.data.data), staleTime: 60000 });
  useEffect(() => { if (existing.data) reset(fromApi(existing.data)); }, [existing.data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (isNew && user && user.reporter_id) setValue('reporter_id', user.reporter_id); }, [isNew, user]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (status) => {
    const f = getValues(); setBusy(true); setErrs({});
    const body = {
      slug: f.slug || undefined, status, category_id: f.category_id || null, district_id: f.district_id || null, reporter_id: f.reporter_id || null, featured_image: f.featured_image || null,
      image_caption: f.image_caption || null, image_credit: f.image_credit || null, video_url: f.video_url || null, is_featured: f.is_featured, is_breaking: f.is_breaking, is_trending: f.is_trending,
      is_editors_pick: f.is_editors_pick, show_image_home: f.show_image_home, show_image_single: f.show_image_single, show_video_home: f.show_video_home, show_video_single: f.show_video_single, priority: Number(f.priority) || 0, allow_comments: f.allow_comments,
      published_at: status === 'published' && f.published_at ? fromLocalInput(f.published_at) : undefined, scheduled_at: status === 'scheduled' ? fromLocalInput(f.scheduled_at) : undefined,
      tags: f.tags.split(',').map((x) => x.trim()).filter(Boolean), category_ids: f.category_ids.map(Number),
      translations: { kn: trPayload(f.kn), en: trPayload(f.en) },
    };
    try {
      const r = isNew ? await api.post('/admin/news', body) : await api.put(`/admin/news/${id}`, body);
      toast(r.data.message || 'Saved'); qc.invalidateQueries({ queryKey: ['admin-news'] }); qc.invalidateQueries({ queryKey: ['dash'] });
      if (isNew) nav(`/admin/news/${r.data.data.id}`, { replace: true }); else { reset(fromApi(r.data.data)); qc.setQueryData(['news-edit', id], r.data.data); }
    } catch (e) { setErrs((e.response && e.response.data && e.response.data.details) || {}); toastErr(e); } finally { setBusy(false); }
  };
  // URL slug: new blogs get it from the headline (English if given, else Kannada converted to English letters)
  // until the user types their own. Saved blogs keep their slug so old links keep working.
  const [slugTouched, setSlugTouched] = useState(false);
  const knTitle = watch('kn.title'); const enTitle = watch('en.title');
  const slugFromHeadline = () => makeSlug((enTitle || '').trim() || knTitle || '');
  useEffect(() => { if (isNew && !slugTouched) setValue('slug', slugFromHeadline()); }, [isNew, slugTouched, knTitle, enTitle]); // eslint-disable-line react-hooks/exhaustive-deps
  const slugReg = register('slug');
  const onSlugInput = (e) => {
    const v = e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9\u0C80-\u0CFF\u200C\u200D-]/g, '').replace(/-{2,}/g, '-').slice(0, 90);
    e.target.value = v; setSlugTouched(true); slugReg.onChange(e);
  };
  if (!isNew && existing.isLoading) return <div>Loading…</div>;
  if (!isNew && existing.isError) return <div className="alert alert-danger">Could not load this article (it may not exist, or you may not have access).</div>;
  const w = watch(); const status = existing.data ? existing.data.status : 'draft';
  const trTab = (lang) => (
    <div key={lang} className={tab === lang ? '' : 'd-none'}>
      <div className="mb-3"><label className="form-label fw-semibold">Headline ({lang === 'kn' ? 'ಕನ್ನಡ' : 'English'})</label><input className={`form-control form-control-lg ${lang === 'kn' ? 'kn-input' : ''}`} {...register(`${lang}.title`)} lang={lang} />{errs[`translations.${lang}.title`] && <div className="text-danger small">{errs[`translations.${lang}.title`]}</div>}</div>
      <div className="mb-3"><label className="form-label fw-semibold">Sub-headline</label><input className={`form-control ${lang === 'kn' ? 'kn-input' : ''}`} {...register(`${lang}.subtitle`)} lang={lang} /></div>
      <div className="mb-3"><label className="form-label fw-semibold">Short description (shown on cards & search)</label><textarea rows={2} maxLength={1000} className={`form-control ${lang === 'kn' ? 'kn-input' : ''}`} {...register(`${lang}.summary`)} lang={lang} /></div>
      <label className="form-label fw-semibold">Blog content</label>
      <Controller control={control} name={`${lang}.content`} render={({ field }) => <RichEditor value={field.value} onChange={field.onChange} placeholder={`${lang} content`} />} />
      <div className="row g-3 mt-1">
        <div className="col-md-6"><label className="form-label fw-semibold">SEO title ({lang})</label><input className="form-control" {...register(`${lang}.meta_title`)} /></div>
        <div className="col-md-6"><label className="form-label fw-semibold">SEO keywords ({lang})</label><input className="form-control" {...register(`${lang}.meta_keywords`)} /></div>
        <div className="col-12"><label className="form-label fw-semibold">SEO description ({lang})</label><textarea rows={2} className="form-control" {...register(`${lang}.meta_description`)} /></div>
      </div>
    </div>
  );
  return (
    <>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <h4 className="m-0 me-auto">{isNew ? 'New article' : 'Edit article'} {!isNew && <StatusBadge s={status} />}</h4>
        <button className="btn btn-outline-secondary" onClick={() => setPreview(getValues())}>👁 Preview</button>
        <button className="btn btn-outline-dark" disabled={busy} onClick={() => save(canPublish ? (status === 'published' || status === 'scheduled' || status === 'archived' ? status : 'draft') : 'draft')}>{canPublish ? 'Save' : 'Save draft'}</button>
        {!canPublish && <button className="btn btn-primary" disabled={busy} onClick={() => save('pending')}>Submit for approval</button>}
        {canPublish && status !== 'published' && <button className="btn btn-success" disabled={busy} onClick={() => save('published')}>Publish now</button>}
        {canPublish && <button className="btn btn-outline-primary" disabled={busy || !w.scheduled_at} title={w.scheduled_at ? '' : 'Pick a schedule time on the right first'} onClick={() => save('scheduled')}>Schedule</button>}
      </div>
      <div className="row g-3">
        <div className="col-xl-8">
          <div className="panel">
            <ul className="nav nav-tabs lang-tabs mb-3"><li className="nav-item"><button className={`nav-link ${tab === 'kn' ? 'active' : ''}`} onClick={() => setTab('kn')}>ಕನ್ನಡ {w.kn.title && '✓'}</button></li><li className="nav-item"><button className={`nav-link ${tab === 'en' ? 'active' : ''}`} onClick={() => setTab('en')}>English {w.en.title && '✓'}</button></li></ul>
            {trTab('kn')}{trTab('en')}
            <div className="form-text mt-2">Fill in one or both languages. A missing language falls back to the other on the public site.</div>
          </div>
        </div>
        <div className="col-xl-4">
          <div className="panel mb-3"><h5>Organise</h5>
            <label className="form-label fw-semibold mb-1">Category</label><select className="form-select mb-2" {...register('category_id')}><option value="">— none —</option>{(cats.data || []).map((c) => <option key={c.id} value={c.id}>{c.name_en} / {c.name_kn}</option>)}</select>
            <label className="form-label fw-semibold mb-1">District</label><select className="form-select mb-2" {...register('district_id')}><option value="">— none —</option>{(dists.data || []).map((c) => <option key={c.id} value={c.id}>{c.name_en} / {c.name_kn}</option>)}</select>
            <label className="form-label fw-semibold mb-1">Authors</label><select className="form-select mb-2" {...register('reporter_id')}><option value="">— none —</option>{(reps.data || []).map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}</select>
            <label className="form-label fw-semibold mb-1">Also show in categories</label>
            <Controller control={control} name="category_ids" render={({ field }) => <div className="border rounded p-2 mb-2" style={{ maxHeight: 110, overflowY: 'auto' }}>{(cats.data || []).map((c) => <label key={c.id} className="d-inline-flex gap-1 me-3 small align-items-center"><input type="checkbox" checked={(field.value || []).includes(c.id)} onChange={() => field.onChange((field.value || []).includes(c.id) ? field.value.filter((x) => x !== c.id) : [...(field.value || []), c.id])} />{c.name_en}</label>)}</div>} />
            <label className="form-label fw-semibold mb-1">Tags</label><input className="form-control kn-input" placeholder="comma, separated, tags" {...register('tags')} />
          </div>
          <div className="panel mb-3"><h5>Featured image & media</h5>
            <Controller control={control} name="featured_image" render={({ field }) => <ImageField value={field.value} sizeNote={{ rec: [1200, 675], min: [800, 450] }} onChange={(u, m) => { field.onChange(u); if (m && !getValues('image_caption')) setValue('image_caption', m.caption || ''); }} />} />
            <div className="border rounded-3 px-3 py-2 mb-2 bg-light">
              <div className="small fw-semibold text-muted mb-1">Show the featured image on:</div>
              <div className="form-check mb-1"><input className="form-check-input" type="checkbox" id="show_image_home" {...register('show_image_home')} /><label className="form-check-label" htmlFor="show_image_home">Home page & blog lists</label></div>
              <div className="form-check"><input className="form-check-input" type="checkbox" id="show_image_single" {...register('show_image_single')} /><label className="form-check-label" htmlFor="show_image_single">Blog page (single post)</label></div>
            </div>
            <input className="form-control mb-2 kn-input" placeholder="Image caption" {...register('image_caption')} /><input className="form-control mb-2" placeholder="Image credit (photographer / agency)" {...register('image_credit')} />
            <Controller control={control} name="video_url" render={({ field }) => <ImageField label="Video (optional)" type="video" value={field.value} onChange={(u) => field.onChange(u)} hint="YouTube link or an uploaded video" />} />
            <div className="border rounded-3 px-3 py-2 mb-2 bg-light">
              <div className="small fw-semibold text-muted mb-1">Show the video on:</div>
              <div className="form-check mb-1"><input className="form-check-input" type="checkbox" id="show_video_home" {...register('show_video_home')} /><label className="form-check-label" htmlFor="show_video_home">Home page & blog lists</label></div>
              <div className="form-check"><input className="form-check-input" type="checkbox" id="show_video_single" {...register('show_video_single')} /><label className="form-check-label" htmlFor="show_video_single">Blog page (single post)</label></div>
            </div>
          </div>
          {canPublish && <div className="panel mb-3"><h5>Placement & schedule</h5>
            {[['is_featured', 'Feature on homepage'], ['is_breaking', 'Breaking blog (ticker)'], ['is_trending', 'Trending'], ['is_editors_pick', "Editor's pick"], ['allow_comments', 'Allow comments']].map(([k, l]) => <div key={k} className="form-check form-switch mb-1"><input className="form-check-input" type="checkbox" id={k} {...register(k)} /><label className="form-check-label" htmlFor={k}>{l}</label></div>)}
            <label className="form-label fw-semibold mt-2 mb-1">Priority (−100…100, higher first)</label><input type="number" className="form-control mb-2" {...register('priority')} />
            <label className="form-label fw-semibold mb-1">Publish date/time (India time)</label><input type="datetime-local" className="form-control mb-2" {...register('published_at')} />
            <label className="form-label fw-semibold mb-1">Schedule for (India time)</label><input type="datetime-local" className="form-control" {...register('scheduled_at')} />{errs.scheduled_at && <div className="text-danger small">{errs.scheduled_at}</div>}
            <label className="form-label fw-semibold mt-2 mb-1 d-flex align-items-center">URL slug
              <button type="button" className="btn btn-link btn-sm ms-auto p-0" title="English letters, made from the headline" onClick={() => { setValue('slug', slugFromHeadline(), { shouldDirty: true }); if (isNew) setSlugTouched(false); }}>↺ English</button>
              <button type="button" className="btn btn-link btn-sm ms-2 p-0" title="Kannada letters, from the Kannada headline" disabled={!knTitle} onClick={() => { setValue('slug', makeSlug(knTitle, 90, true), { shouldDirty: true }); setSlugTouched(true); }}>↺ ಕನ್ನಡ</button></label>
            <input className="form-control" placeholder="made from the headline – or type your own" {...slugReg} onChange={onSlugInput} />
            <div className="form-text">English or Kannada letters, numbers and hyphens. Link: <code>/kn/blog/{w.slug || 'your-blog-title'}</code>{!isNew && ' · Changing this changes the blog\'s link – old shared links will stop working.'}</div>
            {errs.slug && <div className="text-danger small">{errs.slug}</div>}
          </div>}
          {!canPublish && <div className="alert alert-info small">Your articles are reviewed by an editor before they go live. Use <b>Submit for approval</b> when ready.</div>}
        </div>
      </div>
      {preview && <Modal wide title="Preview" onClose={() => setPreview(null)}>
        <div className="d-flex gap-2 mb-3">{['kn', 'en'].map((l) => <button key={l} className={`btn btn-sm ${tab === l ? 'btn-dark' : 'btn-outline-dark'}`} onClick={() => setTab(l)}>{l === 'kn' ? 'ಕನ್ನಡ' : 'English'}</button>)}</div>
        <article style={{ maxWidth: 760, margin: '0 auto', fontFamily: "'Noto Sans Kannada', Inter, sans-serif" }}>
          <h1 style={{ fontFamily: "'Noto Serif Kannada', serif", fontWeight: 800 }}>{preview[tab].title || '(no headline)'}</h1>
          {preview[tab].subtitle && <p className="lead">{preview[tab].subtitle}</p>}
          {preview.featured_image && <figure><img src={mediaUrl(preview.featured_image)} alt="" style={{ width: '100%', borderRadius: 8 }} /><figcaption className="small text-muted">{preview.image_caption} {preview.image_credit && `— ${preview.image_credit}`}</figcaption></figure>}
          <iframe title="Blog preview" sandbox="" style={{ width: '100%', height: 420, border: '1px solid #e3e6ec', borderRadius: 8 }} srcDoc={`<meta charset="utf-8"><style>body{font:18px/1.9 'Noto Sans Kannada',Inter,sans-serif;margin:14px}img{max-width:100%}iframe,video{width:100%}</style>${preview[tab].content || ''}`} />
          <p className="small text-muted">Preview shows editor content; the server sanitises HTML on save.</p>
        </article>
      </Modal>}
    </>
  );
}
