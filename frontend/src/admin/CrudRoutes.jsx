import { useState } from 'react';
import AdDisplay from './AdDisplay';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuth } from '../store/AuthContext';
import { useSettings } from '../hooks';
import { toast, toastErr } from './ui';
import CrudPage from './CrudPage';
import * as R from './resources';

// On/off switch for the breaking ticker bar shown on the public site.
// Uses the same "ticker_enabled" setting as Settings → Header.
function TickerSwitch() {
  const { can } = useAuth(); const qc = useQueryClient(); const { data: s } = useSettings();
  const [busy, setBusy] = useState(false);
  if (!s) return null;
  const on = s.ticker_enabled === '1'; const allowed = can('manage_settings');
  const toggle = async () => {
    setBusy(true);
    try {
      await api.put('/admin/settings', { ticker_enabled: on ? '0' : '1' });
      await Promise.all([qc.invalidateQueries({ queryKey: ['settings'] }), qc.invalidateQueries({ queryKey: ['admin-settings'] })]);
      toast(on ? 'Breaking ticker turned OFF on the website' : 'Breaking ticker turned ON on the website');
    } catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  return (
    <div className="panel mb-3 d-flex flex-wrap align-items-center gap-3">
      <div className="me-auto">
        <b>Show breaking ticker on website</b>
        <div className="small text-muted">{on ? 'The ticker bar is visible to visitors.' : 'The ticker bar is hidden from visitors. Your headlines below are kept.'}</div>
      </div>
      <div className="form-check form-switch m-0" title={allowed ? '' : 'Only users who can manage settings can change this'}>
        <input className="form-check-input" type="checkbox" role="switch" id="ticker-switch" style={{ width: '3em', height: '1.5em', cursor: allowed ? 'pointer' : 'not-allowed' }}
          checked={on} disabled={!allowed || busy} onChange={toggle} />
        <label className="form-check-label ms-2 fw-semibold" htmlFor="ticker-switch" style={{ color: on ? '#198754' : '#6c757d' }}>{on ? 'Enabled' : 'Disabled'}</label>
      </div>
    </div>
  );
}

export default function CrudRoutes({ name }) {
  const cfg = R[name];
  if (name === 'ads') {
    return (<><div className="mb-3"><Link className="btn btn-outline-dark btn-sm" to="/admin/ads/report">📊 View performance reports</Link></div><AdDisplay /><CrudPage cfg={cfg} /></>);
  }
  if (name === 'breaking') return (<><TickerSwitch /><CrudPage cfg={cfg} /></>);
  return <CrudPage cfg={cfg} />;
}
