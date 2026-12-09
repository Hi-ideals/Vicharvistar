import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuth } from '../store/AuthContext';
import { toast, toastErr } from './ui';

const SECTIONS = [
  ['header', 'Header (top of every page)'], ['home_banner', 'Homepage banner'], ['sidebar', 'Sidebar'], ['between_news', 'Between blogs'],
  ['article', 'Article page'], ['footer', 'Footer'], ['mobile', 'Mobile only'],
];
const MODES = [['single', 'Single ad (first active)'], ['stack', 'Show all, stacked'], ['slider', 'Auto-sliding (rotate)']];

/** Per-section display mode: one ad, all ads stacked, or several ads sliding automatically in one box. */
export default function AdDisplay() {
  const { can } = useAuth(); const qc = useQueryClient();
  const [open, setOpen] = useState(false); const [cfg, setCfg] = useState(null); const [busy, setBusy] = useState(false);
  const { data: settings } = useQuery({ queryKey: ['admin-settings'], queryFn: () => api.get('/admin/settings').then((r) => r.data.data) });
  const { data: counts } = useQuery({ queryKey: ['ad-counts'], queryFn: () => api.get('/admin/advertisements', { params: { limit: 100, is_active: 1 } }).then((r) => r.data.data.reduce((a, x) => ({ ...a, [x.position]: (a[x.position] || 0) + 1 }), {})) });
  useEffect(() => { if (settings && !cfg) { let o = {}; try { o = JSON.parse(settings.ad_display || '{}') || {}; } catch { /* ignore */ } setCfg(o); } }, [settings, cfg]);
  if (!cfg) return null;
  const canEdit = can('manage_ads');
  const get = (p) => cfg[p] || { mode: p === 'sidebar' ? 'stack' : 'single', seconds: 5 };
  const set = (p, patch) => setCfg({ ...cfg, [p]: { ...get(p), ...patch } });
  const save = async () => {
    setBusy(true);
    const body = Object.fromEntries(SECTIONS.map(([p]) => { const c = get(p); return [p, c.mode === 'slider' ? { mode: c.mode, seconds: Number(c.seconds) || 5 } : { mode: c.mode }]; }));
    try { await api.put('/admin/settings', { ad_display: JSON.stringify(body) }); qc.invalidateQueries({ queryKey: ['admin-settings'] }); toast('Ad display saved'); } catch (e) { toastErr(e); }
    setBusy(false);
  };
  return (
    <div className="panel mb-3">
      <button type="button" className="btn btn-link p-0 text-decoration-none fw-bold" onClick={() => setOpen(!open)} aria-expanded={open}>🎞 Display mode per section {open ? '▴' : '▾'}</button>
      <span className="small text-muted ms-2">Choose one ad, all ads, or several ads sliding automatically.</span>
      {open && (
        <div className="mt-3">
          <div className="table-responsive"><table className="table align-middle mb-2"><thead><tr><th>Section</th><th>Active ads</th><th>Display</th><th>Slide every</th></tr></thead><tbody>
            {SECTIONS.map(([p, label]) => { const c = get(p); const n = (counts && counts[p]) || 0; return (
              <tr key={p}><td>{label}</td><td>{n}</td>
                <td><select className="form-select form-select-sm" disabled={!canEdit} value={c.mode} onChange={(e) => set(p, { mode: e.target.value })}>{MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></td>
                <td style={{ width: 150 }}>{c.mode === 'slider' ? <div className="input-group input-group-sm"><input type="number" min="2" max="60" className="form-control" disabled={!canEdit} value={c.seconds || 5} onChange={(e) => set(p, { seconds: e.target.value })} /><span className="input-group-text">sec</span></div> : <span className="text-muted">—</span>}</td></tr>); })}
          </tbody></table></div>
          <p className="small text-muted mb-2">Sliding needs two or more active ads in that section (add more with “+ Add new” and pick the same Position). Slides pause on hover and stop for visitors who prefer reduced motion.</p>
          {canEdit && <button className="btn btn-danger btn-sm" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save display settings'}</button>}
        </div>
      )}
    </div>
  );
}
