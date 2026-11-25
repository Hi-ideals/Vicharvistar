import axios from 'axios';

export const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
const MEDIA_BASE = (import.meta.env.VITE_MEDIA_BASE || '').replace(/\/$/, '');

export const mediaUrl = (u) => {
  if (!u) return '';
  if (/^(https?:)?\/\//.test(u) || u.startsWith('data:') || u.startsWith('blob:')) return u;
  return `${MEDIA_BASE || API_BASE}${u}`;
};

const api = axios.create({ baseURL: `${API_BASE}/api/v1`, timeout: 30000 });

api.interceptors.request.use((cfg) => {
  let token = null;
  try { token = localStorage.getItem('admin_token'); } catch { /* storage unavailable */ }
  if (token && cfg.url && (cfg.url.startsWith('/admin') || cfg.url.startsWith('/auth'))) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

api.interceptors.response.use((r) => r, (err) => {
  const status = err.response && err.response.status;
  if (status === 401 && window.location.pathname.startsWith('/admin') && !window.location.pathname.endsWith('/login')) {
    try { localStorage.removeItem('admin_token'); } catch { /* ignore */ }
    window.location.assign('/admin/login');
  }
  if (status === 503 && err.response.data && /maintenance/i.test(err.response.data.error || '')) window.dispatchEvent(new CustomEvent('site-maintenance'));
  return Promise.reject(err);
});

export const errMsg = (e) => {
  const d = e && e.response && e.response.data;
  if (d && d.details) return `${d.error}: ${Object.entries(d.details).map(([k, v]) => `${k} – ${v}`).join('; ')}`;
  return (d && d.error) || (e && e.message) || 'Something went wrong';
};

export default api;
