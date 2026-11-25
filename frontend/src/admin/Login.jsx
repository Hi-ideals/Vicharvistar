import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { errMsg } from '../services/api';
import '../styles/admin.css';
import 'bootstrap/dist/css/bootstrap.min.css';

export default function Login() {
  const { user, login } = useAuth(); const nav = useNavigate(); const loc = useLocation();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { document.body.classList.add('admin'); return () => document.body.classList.remove('admin'); }, []);
  if (user) return <Navigate to={(loc.state && loc.state.from) || '/admin'} replace />;
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await login(email, password); nav((loc.state && loc.state.from) || '/admin', { replace: true }); } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <h4 className="mb-1">Sign in</h4><p className="text-muted small mb-4">News portal administration</p>
        <label className="form-label fw-semibold" htmlFor="em">Email</label><input id="em" className="form-control mb-3" type="email" required autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="form-label fw-semibold" htmlFor="pw">Password</label><input id="pw" className="form-control mb-3" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <div className="alert alert-danger py-2 small" role="alert">{err}</div>}
        <button className="btn btn-danger w-100" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <a href="/" className="d-block text-center mt-3 small">← Back to website</a>
      </form>
    </div>
  );
}
