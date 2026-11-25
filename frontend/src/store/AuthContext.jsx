import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

const readToken = () => { try { return localStorage.getItem('admin_token'); } catch { return null; } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!readToken());

  useEffect(() => {
    if (!readToken()) return;
    api.get('/auth/me').then((r) => setUser(r.data.user)).catch(() => { try { localStorage.removeItem('admin_token'); } catch { /* ignore */ } }).finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const r = await api.post('/auth/login', { email, password });
    try { localStorage.setItem('admin_token', r.data.token); } catch { /* ignore */ }
    const me = await api.get('/auth/me');
    setUser(me.data.user);
    return me.data.user;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* token may already be invalid */ }
    try { localStorage.removeItem('admin_token'); } catch { /* ignore */ }
    setUser(null);
  }, []);

  const can = useCallback((perm) => !!user && (user.role === 'super_admin' || user.permissions.includes(perm)), [user]);
  const value = useMemo(() => ({ user, loading, login, logout, can }), [user, loading, login, logout, can]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
