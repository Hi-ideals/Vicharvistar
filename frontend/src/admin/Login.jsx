import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { errMsg, mediaUrl } from '../services/api';
import { useSettings, useFavicon } from '../hooks';
import '../styles/admin.css';
import '../styles/admin-3d.css';
import '../styles/login.css';
import 'bootstrap/dist/css/bootstrap.min.css';

const MailIcon = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></svg>;
const LockIcon = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="3" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>;
const EyeIcon = ({ off }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{off && <path d="m4 4 16 16" />}</svg>;

export default function Login() {
  const { user, login } = useAuth(); const nav = useNavigate(); const loc = useLocation();
  const { data: s } = useSettings(); useFavicon();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [show, setShow] = useState(false);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [caps, setCaps] = useState(false);
  useEffect(() => { document.body.classList.add('admin'); return () => document.body.classList.remove('admin'); }, []);
  if (user) return <Navigate to={(loc.state && loc.state.from) || '/admin'} replace />;
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await login(email, password); nav((loc.state && loc.state.from) || '/admin', { replace: true }); } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  const name = (s && (s.site_name_en || s.site_name_kn)) || 'Blog Portal';
  const nameKn = s && s.site_name_kn; const tag = s && (s.tagline_en || s.tagline_kn);
  const logo = s && s.logo ? mediaUrl(s.logo) : null;
  return (
    <div className="lg-wrap">
      <span className="lg-orb lg-orb1" /><span className="lg-orb lg-orb2" /><span className="lg-orb lg-orb3" />
      <div className="lg-shell">
        <aside className="lg-brand">
          <div className="lg-logo-ring">{logo ? <img src={logo} alt={name} /> : <span className="lg-logo-fallback">{name.slice(0, 1)}</span>}</div>
          <h1>{nameKn || name}</h1>
          {nameKn && nameKn !== name && <p className="lg-sub">{name}</p>}
          {tag && <p className="lg-tag">{tag}</p>}
          <ul className="lg-points">
            <li>Publish and manage blogs</li><li>Photos, videos and galleries</li><li>Ads, popups and live updates</li>
          </ul>
        </aside>
        <form className="lg-form" onSubmit={submit}>
          <div className="lg-mobile-logo">{logo && <img src={logo} alt={name} />}</div>
          <h2>Welcome back</h2>
          <p className="lg-hint">Sign in to the administration panel</p>
          <label htmlFor="em">Email</label>
          <div className="lg-field"><MailIcon /><input id="em" type="email" required autoFocus autoComplete="username" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <label htmlFor="pw">Password</label>
          <div className="lg-field"><LockIcon />
            <input id="pw" type={show ? 'text' : 'password'} required autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyUp={(e) => setCaps(e.getModifierState && e.getModifierState('CapsLock'))} />
            <button type="button" className="lg-eye" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} title={show ? 'Hide password' : 'Show password'}><EyeIcon off={show} /></button>
          </div>
          {caps && <div className="lg-caps">⚠ Caps Lock is on</div>}
          {err && <div className="lg-err" role="alert">{err}</div>}
          <button className="lg-btn" disabled={busy}>{busy ? <><span className="lg-spin" />Signing in…</> : 'Sign in'}</button>
          <a href="/" className="lg-back">← Back to website</a>
        </form>
      </div>
    </div>
  );
}
