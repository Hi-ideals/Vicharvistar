import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errMsg, mediaUrl } from '../services/api';
import { useAuth } from '../store/AuthContext';
import { Field, ImageField, Pager, StatusBadge, dt, toast, toastErr, BulkBar, RowCheck, SelectAll, runBulk, useSelection } from './ui';

/* ---------------- comments ---------------- */
export function Comments() {
  const qc = useQueryClient(); const [status, setStatus] = useState('pending'); const [page, setPage] = useState(1); const [limit, setLimit] = useState(20); const { can } = useAuth();
  const { data } = useQuery({ queryKey: ['comments-admin', status, page, limit], queryFn: () => api.get('/admin/comments', { params: { status, page, limit } }).then((r) => r.data), placeholderData: (p) => p });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['comments-admin'] }); qc.invalidateQueries({ queryKey: ['dash'] }); };
  const mod = useMutation({ mutationFn: ({ id, status }) => api.patch(`/admin/comments/${id}`, { status }), onSuccess: refresh, onError: toastErr });
  const del = useMutation({ mutationFn: (id) => api.delete(`/admin/comments/${id}`), onSuccess: () => { toast('Deleted'); refresh(); }, onError: toastErr });
  const S = useSelection(data && data.data);
  const bulkMod = async (st, label) => { await runBulk(S.sel, (id) => api.patch(`/admin/comments/${id}`, { status: st }), label); S.clear(); refresh(); };
  const bulkDel = async () => { if (!window.confirm(`Delete ${S.count} selected comment(s)?`)) return; await runBulk(S.sel, (id) => api.delete(`/admin/comments/${id}`), 'deleted'); S.clear(); refresh(); };
  return (<>
    <div className="d-flex gap-2 align-items-center mb-3"><h4 className="m-0 me-auto">Comments</h4>{['pending', 'approved', 'rejected'].map((s) => <button key={s} className={`btn btn-sm ${status === s ? 'btn-dark' : 'btn-outline-dark'}`} onClick={() => { setStatus(s); setPage(1); }}>{s}</button>)}</div>
    <BulkBar s={S}>{status !== 'approved' && <button className="btn btn-sm btn-success" onClick={() => bulkMod('approved', 'approved')}>Approve</button>}{status !== 'rejected' && <button className="btn btn-sm btn-outline-secondary" onClick={() => bulkMod('rejected', 'rejected')}>Reject</button>}{can('delete') && <button className="btn btn-sm btn-outline-danger" onClick={bulkDel}>Delete</button>}</BulkBar>
    <div className="panel p-0"><table className="table mb-0"><thead><tr><th style={{ width: 36 }}><SelectAll s={S} /></th><th colSpan={2} className="small text-muted fw-normal">Select all on this page</th></tr></thead><tbody>{(data ? data.data : []).map((c) => <tr key={c.id} className={S.has(c.id) ? 'row-sel' : ''}><td style={{ width: 36 }}><RowCheck s={S} id={c.id} /></td><td><b>{c.author_name}</b> <span className="text-muted small">{c.author_email}</span><div>{c.body}</div><div className="small text-muted">on <a href={`/kn/news/${c.news_slug}`} target="_blank" rel="noopener noreferrer">{c.news_title}</a> · {dt(c.created_at)}</div></td>
      <td className="text-end text-nowrap">{status !== 'approved' && <button className="btn btn-sm btn-success me-1" onClick={() => mod.mutate({ id: c.id, status: 'approved' })}>Approve</button>}{status !== 'rejected' && <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => mod.mutate({ id: c.id, status: 'rejected' })}>Reject</button>}{can('delete') && <button className="btn btn-sm btn-outline-danger" onClick={() => del.mutate(c.id)}>Delete</button>}</td></tr>)}
      {data && !data.data.length && <tr><td colSpan={3} className="text-center text-muted py-4">No {status} comments.</td></tr>}</tbody></table></div>
    <Pager meta={data && data.meta} onChange={setPage} onLimit={(n) => { setLimit(n); setPage(1); }} />
  </>);
}

/* ---------------- subscribers ---------------- */
export function Subscribers() {
  const qc = useQueryClient(); const [page, setPage] = useState(1); const [limit, setLimit] = useState(20);
  const { data } = useQuery({ queryKey: ['subs', page, limit], queryFn: () => api.get('/admin/subscribers', { params: { page, limit } }).then((r) => r.data), placeholderData: (p) => p });
  const del = useMutation({ mutationFn: (id) => api.delete(`/admin/subscribers/${id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ['subs'] }); toast('Removed'); }, onError: toastErr });
  const S = useSelection(data && data.data);
  const bulkDel = async () => { if (!window.confirm(`Remove ${S.count} selected subscriber(s)?`)) return; await runBulk(S.sel, (id) => api.delete(`/admin/subscribers/${id}`), 'removed'); S.clear(); qc.invalidateQueries({ queryKey: ['subs'] }); };
  const csv = () => { const rows = (data ? data.data : []).map((s) => `${s.email},${s.lang},${s.created_at}`); const b = new Blob([`email,language,subscribed_at\n${rows.join('\n')}`], { type: 'text/csv' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'subscribers.csv'; a.click(); URL.revokeObjectURL(a.href); };
  return (<>
    <div className="d-flex align-items-center mb-3"><h4 className="m-0 me-auto">Newsletter subscribers</h4><button className="btn btn-outline-dark" onClick={csv}>Export this page (CSV)</button></div>
    <BulkBar s={S}><button className="btn btn-sm btn-outline-danger" onClick={bulkDel}>Remove selected</button></BulkBar>
    <div className="panel p-0"><table className="table mb-0"><thead><tr><th style={{ width: 36 }}><SelectAll s={S} /></th><th>Email</th><th>Language</th><th>Active</th><th>Subscribed</th><th /></tr></thead><tbody>{(data ? data.data : []).map((s) => <tr key={s.id} className={S.has(s.id) ? 'row-sel' : ''}><td><RowCheck s={S} id={s.id} /></td><td>{s.email}</td><td>{s.lang}</td><td>{s.is_active ? '✔' : '—'}</td><td>{dt(s.created_at)}</td><td className="text-end"><button className="btn btn-sm btn-outline-danger" onClick={() => del.mutate(s.id)}>Remove</button></td></tr>)}</tbody></table></div>
    <Pager meta={data && data.meta} onChange={setPage} onLimit={(n) => { setLimit(n); setPage(1); }} />
  </>);
}

/* ---------------- audit logs ---------------- */
const fmtIp = (ip) => {
  if (!ip) return { text: '—', note: '' };
  const v4 = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i); if (v4) ip = v4[1];
  if (ip === '::1' || ip === '127.0.0.1') return { text: '127.0.0.1', note: 'this computer' };
  return { text: ip, note: '' };
};
function IpCell({ ip }) { const f = fmtIp(ip); return <><span style={{ fontFamily: 'ui-monospace, Consolas, monospace' }}>{f.text}</span>{f.note && <div className="text-muted" style={{ fontSize: '.7rem' }}>{f.note}</div>}</>; }
// Long JSON details are summarised; click to expand.
function AuditDetails({ raw }) {
  if (!raw) return <span>—</span>;
  let o = null; try { o = JSON.parse(raw); } catch { /* plain text */ }
  const keys = o && Array.isArray(o.keys) ? o.keys : null;
  const summary = keys ? `Updated ${keys.length} setting${keys.length === 1 ? '' : 's'}` : (raw.length > 90 ? `${raw.slice(0, 90)}…` : raw);
  if (!keys && raw.length <= 90) return <span style={{ wordBreak: 'break-word' }}>{raw}</span>;
  return <details><summary style={{ cursor: 'pointer' }}>{summary}</summary><div style={{ wordBreak: 'break-word', marginTop: 4 }}>{keys ? keys.join(', ') : raw}</div></details>;
}

export function AuditLogs() {
  const [page, setPage] = useState(1); const [limit, setLimit] = useState(50); const [entity, setEntity] = useState(''); const [action, setAction] = useState('');
  const { data } = useQuery({ queryKey: ['audit', page, limit, entity, action], queryFn: () => api.get('/admin/audit-logs', { params: { page, limit, entity: entity || undefined, action: action || undefined } }).then((r) => r.data), placeholderData: (p) => p });
  return (<>
    <div className="d-flex gap-2 align-items-center mb-3"><h4 className="m-0 me-auto">Audit logs</h4>
      <select className="form-select" style={{ maxWidth: 170 }} value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }}><option value="">All entities</option>{['news', 'user', 'category', 'district', 'media', 'advertisement', 'settings', 'page', 'reporter', 'comment', 'gallery', 'video'].map((e) => <option key={e}>{e}</option>)}</select>
      <select className="form-select" style={{ maxWidth: 150 }} value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}><option value="">All actions</option>{['create', 'update', 'delete', 'status', 'login', 'login_failed', 'logout', 'upload', 'duplicate', 'moderate'].map((e) => <option key={e}>{e}</option>)}</select></div>
    <div className="panel p-0"><div className="table-responsive"><table className="table table-sm table-hover mb-0"><thead><tr><th>When</th><th>User</th><th>Action</th><th>Entity</th><th>IP address</th><th>Details</th></tr></thead>
      <tbody>{(data ? data.data : []).map((l) => <tr key={l.id}><td className="text-nowrap">{dt(l.created_at)}</td><td>{l.user_name || <span className="text-muted">—</span>}<div className="small text-muted">{l.user_email}</div></td><td><span className="badge bg-dark">{l.action}</span></td><td>{l.entity} {l.entity_id && `#${l.entity_id}`}</td><td className="small text-nowrap"><IpCell ip={l.ip} /></td><td className="small text-muted" style={{ maxWidth: 360 }}><AuditDetails raw={l.details} /></td></tr>)}</tbody></table></div></div>
    <Pager meta={data && data.meta} onChange={setPage} onLimit={(n) => { setLimit(n); setPage(1); }} />
  </>);
}

/* ---------------- profile ---------------- */
export function Profile() {
  const { logout, user } = useAuth(); const [f, setF] = useState({ current_password: '', new_password: '', confirm: '' }); const [msg, setMsg] = useState(null);
  const submit = async (e) => {
    e.preventDefault(); setMsg(null);
    if (f.new_password !== f.confirm) return setMsg({ err: 'New passwords do not match' });
    try { await api.post('/auth/change-password', { current_password: f.current_password, new_password: f.new_password }); toast('Password changed — please sign in again'); setTimeout(logout, 900); } catch (x) { setMsg({ err: errMsg(x) }); }
  };
  return (<div style={{ maxWidth: 460 }}><h4>Change password</h4><p className="text-muted">Signed in as {user.email}</p>
    <form className="panel" onSubmit={submit}>
      <Field label="Current password"><input type="password" className="form-control" required autoComplete="current-password" value={f.current_password} onChange={(e) => setF({ ...f, current_password: e.target.value })} /></Field>
      <Field label="New password" hint="At least 10 characters"><input type="password" className="form-control" required minLength={10} autoComplete="new-password" value={f.new_password} onChange={(e) => setF({ ...f, new_password: e.target.value })} /></Field>
      <Field label="Confirm new password"><input type="password" className="form-control" required autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field>
      {msg && <div className="alert alert-danger py-2">{msg.err}</div>}<button className="btn btn-danger">Update password</button></form></div>);
}

/* ---------------- website settings ---------------- */
const GROUPS = [
  ['Identity', [['site_name_kn', 'Site name (ಕನ್ನಡ)', 'kn'], ['site_name_en', 'Site name (English)'], ['tagline_kn', 'Tagline (ಕನ್ನಡ)', 'kn'], ['tagline_en', 'Tagline (English)'], ['logo', 'Logo', 'image'], ['show_logo_image', 'Show image logo in the header', 'bool'], ['logo_height', 'Logo height (px, 20–300)', 'number'], ['logo_width', 'Logo width (px, 20–800) — leave empty for automatic', 'number'], ['show_logo_text', 'Show text logo (site name + tagline) in the header', 'bool'], ['favicon', 'Favicon (served by the site as /favicon.svg unless changed)', 'image']]],
  ['Header', [['show_login_button', 'Show Login button', 'bool'], ['show_search', 'Show search box (header)', 'bool'], ['ticker_enabled', 'Breaking news ticker', 'bool'], ['show_weather', 'Show weather', 'bool'], ['weather_city', 'Weather city'], ['epaper_url', 'E-paper URL']]],
  ['Footer & contact', [['footer_text_kn', 'Footer text (ಕನ್ನಡ)', 'kn'], ['footer_text_en', 'Footer text (English)'], ['contact_email', 'Contact email'], ['contact_phone', 'Contact phone'], ['contact_address', 'Address']]],
  ['Social media', [['facebook_url', 'Facebook URL'], ['x_url', 'X (Twitter) URL'], ['youtube_url', 'YouTube URL'], ['instagram_url', 'Instagram URL'], ['whatsapp_url', 'WhatsApp channel URL']]],
  ['Language', [['default_language', 'Default language (kn / en)'], ['enabled_languages', 'Enabled languages', 'readonly']]],
  ['Analytics & search console', [['google_analytics_id', 'Google Analytics 4 ID (G-XXXXXXX)'], ['search_console_verification', 'Search Console verification token']]],
  ['Advertising & comments', [['ads_enabled', 'Show advertisements', 'bool'], ['comments_enabled', 'Enable comments', 'bool']]],
  ['Email (newsletter sender)', [['smtp_host', 'SMTP host'], ['smtp_port', 'SMTP port'], ['smtp_user', 'SMTP user'], ['smtp_from', 'From address']]],
  ['Background music (public site)', [['bg_music_enabled', 'Play background music on the website', 'bool'], ['bg_music_url', 'MP3 file', 'audio'], ['bg_music_volume', 'Volume', 'range']]],
  ['Maintenance', [['maintenance_mode', 'Maintenance mode — public site shows a notice; admin keeps working', 'bool']]],
];

/* One MP3 for the public site's background music. The file is uploaded at once; it only goes live after "Save settings". */
function MusicField({ value, onChange }) {
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
    if (!/\.mp3$/i.test(file.name)) { toast('Please choose an .mp3 file', 'err'); return; }
    const fd = new FormData(); fd.append('file', file); setBusy(true);
    try { const r = await api.post('/admin/music/upload', fd); onChange(r.data.data.url); toast('Uploaded. Click "Save settings" to apply.'); } catch (err) { toastErr(err); } finally { setBusy(false); }
  };
  return (
    <Field label="MP3 file (max 15 MB)">
      {value ? <audio controls preload="none" src={mediaUrl(value)} style={{ width: '100%' }} /> : <div className="small text-muted mb-1">No music uploaded yet.</div>}
      <div className="d-flex gap-2 mt-2 flex-wrap">
        <label className="btn btn-sm btn-outline-secondary mb-0">{busy ? 'Uploading…' : value ? 'Replace MP3' : 'Upload MP3'}<input type="file" accept=".mp3,audio/mpeg" hidden disabled={busy} onChange={pick} /></label>
        {value && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => onChange('')}>Remove</button>}
      </div>
    </Field>
  );
}

export function SiteSettings() {
  const qc = useQueryClient(); const [f, setF] = useState(null); const [busy, setBusy] = useState(false);
  const { data } = useQuery({ queryKey: ['admin-settings'], queryFn: () => api.get('/admin/settings').then((r) => r.data.data) });
  useEffect(() => { if (data) setF({ show_logo_image: '1', show_logo_text: '1', logo_height: '56', logo_width: '', ...data }); }, [data]);
  if (!f) return <div>Loading…</div>;
  const set = (k, v) => setF({ ...f, [k]: v });
  const save = async () => {
    if (f.show_logo_image === '0' && f.show_logo_text === '0') { toast('Turn on at least one logo: image or text', 'err'); return; }
    if (f.show_logo_image !== '0' && !f.logo && f.show_logo_text === '0') { toast('No logo image is set — upload one or turn on the text logo', 'err'); return; }
    setBusy(true); try { await api.put('/admin/settings', f); toast('Settings saved'); qc.invalidateQueries({ queryKey: ['admin-settings'] }); qc.invalidateQueries({ queryKey: ['settings'] }); } catch (e) { toastErr(e); } finally { setBusy(false); } };
  return (<>
    <div className="d-flex align-items-center mb-3"><h4 className="m-0 me-auto">Website settings</h4><button className="btn btn-danger" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save settings'}</button></div>
    {f.logo && <div className="panel mb-3"><div className="small text-muted mb-2">Logo preview (as shown in the website header)</div>
      <div style={{ background: '#fff', border: '1px solid #e3e6ec', borderRadius: 8, padding: 12, overflow: 'auto' }}><img src={mediaUrl(f.logo)} alt="" style={{ height: `${Math.min(300, Math.max(20, Number(f.logo_height) || 56))}px`, width: f.logo_width ? `${Math.min(800, Number(f.logo_width))}px` : 'auto', objectFit: 'contain', display: 'block' }} /></div></div>}
    <div className="row g-3">{GROUPS.map(([g, items]) => <div className="col-lg-6" key={g}><div className="panel h-100"><h5>{g}</h5>
      {items.map(([k, label, type]) => type === 'bool' ? <div key={k} className="form-check form-switch mb-2"><input className="form-check-input" type="checkbox" id={k} checked={k === 'show_search' ? f[k] !== '0' : f[k] === '1'} onChange={(e) => set(k, e.target.checked ? '1' : '0')} /><label className="form-check-label" htmlFor={k}>{label}</label></div>
        : type === 'audio' ? <MusicField key={k} value={f[k]} onChange={(v) => set(k, v)} />
        : type === 'range' ? <Field key={k} label={`${label}: ${f[k] === undefined || f[k] === '' ? 40 : f[k]}%`}><input type="range" className="form-range" min="0" max="100" step="5" value={f[k] === undefined || f[k] === '' ? 40 : f[k]} onChange={(e) => set(k, e.target.value)} /></Field>
        : type === 'image' ? <ImageField key={k} label={label} value={f[k]} onChange={(v) => set(k, v)} />
        : type === 'number' ? <Field key={k} label={label}><div className="d-flex gap-2 align-items-center"><input className="form-control" type="number" inputMode="numeric" min={20} max={k === 'logo_width' ? 800 : 300} placeholder={k === 'logo_width' ? 'auto' : ''} style={{ maxWidth: 140 }} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} /><span className="text-muted small">px</span>
          {k === 'logo_height' && <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setF({ ...f, logo_height: '56', logo_width: '' })}>Reset size</button>}</div></Field>
        : <Field key={k} label={label}><input className={`form-control ${type === 'kn' ? 'kn-input' : ''}`} readOnly={type === 'readonly'} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} /></Field>)}</div></div>)}</div>
  </>);
}

/* ---------------- SEO ---------------- */
export function SeoSettings() {
  const qc = useQueryClient(); const [lang, setLang] = useState('kn'); const [f, setF] = useState(null); const [busy, setBusy] = useState(false);
  const { data } = useQuery({ queryKey: ['seo'], queryFn: () => api.get('/admin/seo').then((r) => r.data.data) });
  useEffect(() => { if (data) setF(data[lang] || {}); }, [data, lang]);
  if (!f) return <div>Loading…</div>;
  const set = (k, v) => setF({ ...f, [k]: v });
  const save = async () => {
    setBusy(true);
    try { const body = Object.fromEntries(['meta_title', 'meta_description', 'meta_keywords', 'canonical_url', 'og_image', 'twitter_handle', 'facebook_app_id', 'robots_txt'].map((k) => [k, f[k] ?? ''])); await api.put(`/admin/seo/${lang}`, body); toast('SEO settings saved'); qc.invalidateQueries({ queryKey: ['seo'] }); } catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  return (<>
    <div className="d-flex align-items-center mb-3 gap-2"><h4 className="m-0 me-auto">SEO management</h4>
      {['kn', 'en'].map((l) => <button key={l} className={`btn btn-sm ${lang === l ? 'btn-dark' : 'btn-outline-dark'}`} onClick={() => setLang(l)}>{l === 'kn' ? 'ಕನ್ನಡ' : 'English'}</button>)}<button className="btn btn-danger" disabled={busy} onClick={save}>Save</button></div>
    <div className="row g-3"><div className="col-lg-7"><div className="panel"><h5>Home page meta ({lang})</h5>
      <Field label="Meta title"><input className="form-control kn-input" value={f.meta_title || ''} onChange={(e) => set('meta_title', e.target.value)} /></Field>
      <Field label="Meta description" hint="150–160 characters works best"><textarea rows={3} className="form-control kn-input" value={f.meta_description || ''} onChange={(e) => set('meta_description', e.target.value)} /></Field>
      <Field label="Meta keywords"><input className="form-control kn-input" value={f.meta_keywords || ''} onChange={(e) => set('meta_keywords', e.target.value)} /></Field>
      <Field label="Canonical URL"><input className="form-control" placeholder="https://www.example.com/kn" value={f.canonical_url || ''} onChange={(e) => set('canonical_url', e.target.value)} /></Field>
      <ImageField label="Open Graph / social share image" value={f.og_image} onChange={(v) => set('og_image', v)} hint="1200×630 recommended — used by Facebook, WhatsApp and X" />
      <div className="row"><div className="col-md-6"><Field label="X (Twitter) handle"><input className="form-control" placeholder="@handle" value={f.twitter_handle || ''} onChange={(e) => set('twitter_handle', e.target.value)} /></Field></div><div className="col-md-6"><Field label="Facebook App ID"><input className="form-control" value={f.facebook_app_id || ''} onChange={(e) => set('facebook_app_id', e.target.value)} /></Field></div></div></div></div>
      <div className="col-lg-5"><div className="panel mb-3"><h5>robots.txt (shared by both languages)</h5><textarea rows={7} className="form-control font-monospace" value={f.robots_txt || ''} onChange={(e) => set('robots_txt', e.target.value)} /><div className="form-text">Sitemap lines are appended automatically. Saved from the Kannada tab’s value.</div></div>
        <div className="panel"><h5>Generated for search engines</h5><ul className="mb-0 small"><li><a href="/sitemap.xml" target="_blank" rel="noreferrer">/sitemap.xml</a> — all languages with hreflang</li><li><a href="/news-sitemap.xml" target="_blank" rel="noreferrer">/news-sitemap.xml</a> — Google News (last 48 h)</li><li><a href="/robots.txt" target="_blank" rel="noreferrer">/robots.txt</a></li><li><a href="/rss/kn.xml" target="_blank" rel="noreferrer">/rss/kn.xml</a> · <a href="/rss/en.xml" target="_blank" rel="noreferrer">/rss/en.xml</a></li><li>NewsArticle + BreadcrumbList structured data on every article</li></ul></div></div></div>
  </>);
}

/* ---------------- ad reports ---------------- */
export function AdReports() {
  const [days, setDays] = useState(30);
  const { data } = useQuery({ queryKey: ['adrep', days], queryFn: () => api.get('/admin/advertisement-reports', { params: { days } }).then((r) => r.data.data) });
  const max = data ? Math.max(1, ...data.daily.map((d) => Number(d.impressions))) : 1;
  return (<>
    <div className="d-flex align-items-center gap-2 mb-3"><h4 className="m-0 me-auto">Advertisement reports</h4>{[7, 30, 90].map((d) => <button key={d} className={`btn btn-sm ${days === d ? 'btn-dark' : 'btn-outline-dark'}`} onClick={() => setDays(d)}>{d} days</button>)}</div>
    {data && <><div className="panel mb-3"><h5>Daily impressions</h5>{data.daily.length ? <div className="chart">{data.daily.map((d) => <div key={d.day} className="bar" style={{ height: `${(Number(d.impressions) / max) * 100}%` }} title={`${d.day}: ${d.impressions} impressions, ${d.clicks} clicks`}><span>{d.impressions}</span></div>)}</div> : <p className="text-muted m-0">No data in this period.</p>}</div>
      <div className="panel p-0"><table className="table mb-0"><thead><tr><th>Advertisement</th><th>Position</th><th className="text-end">Impressions</th><th className="text-end">Clicks</th><th className="text-end">CTR</th></tr></thead><tbody>{data.ads.map((a) => <tr key={a.id}><td>{a.title}</td><td>{a.position}</td><td className="text-end">{a.impressions}</td><td className="text-end">{a.clicks}</td><td className="text-end">{a.ctr}%</td></tr>)}</tbody></table></div></>}
  </>);
}
