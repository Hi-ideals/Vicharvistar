import { useEffect, useRef, useState } from 'react';
import { useFavicon } from '../hooks';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { Toaster } from './ui';
import '../styles/admin.css';
import '../styles/admin-3d.css';
import 'bootstrap/dist/css/bootstrap.min.css';

const MENU = [
  ['Overview', [['/admin', 'Dashboard', '▦', 'read', true]]],
  ['Content', [['/admin/news', 'News', '📰', 'read'], ['/admin/breaking', 'Breaking news', '⚡', 'publish'], ['/admin/categories', 'Categories', '🗂', 'read'], ['/admin/districts', 'Districts', '📍', 'read'],
    ['/admin/videos', 'Videos', '🎬', 'read'], ['/admin/galleries', 'Photo galleries', '🖼', 'read'], ['/admin/pages', 'Pages', '📄', 'read'], ['/admin/media', 'Media library', '🗃', 'read'], ['/admin/comments', 'Comments', '💬', 'approve', false, ['approve', 'publish']]]],
  ['Site', [['/admin/navigation', 'Navigation menu', '☰', 'publish'], ['/admin/ads', 'Advertisements', '📢', 'manage_ads'], ['/admin/popups', 'Popups', '🎉', 'manage_ads'], ['/admin/seo', 'SEO', '🔍', 'manage_settings'], ['/admin/settings', 'Website settings', '⚙', 'manage_settings'], ['/admin/backups', 'Backups', '💾', 'manage_settings']]],
  ['People', [['/admin/reporters', 'Reporters', '🎙', 'manage_users'], ['/admin/users', 'Users & roles', '👥', 'manage_users'], ['/admin/subscribers', 'Subscribers', '✉', 'manage_settings'], ['/admin/audit', 'Audit logs', '🧾', 'manage_settings']]],
];

// Mobile-friendly tables: tag every table that has a header row so CSS can show each row as a labelled card on small screens.
function useResponsiveTables(ref) {
  useEffect(() => {
    const root = ref.current; if (!root) return undefined;
    const tag = () => {
      root.querySelectorAll('table.table').forEach((tb) => {
        const heads = [...tb.querySelectorAll('thead th')]; if (!heads.length) return;
        tb.classList.add('rt');
        const labels = heads.map((h) => h.textContent.trim());
        tb.querySelectorAll('tbody tr').forEach((tr) => {
          let col = 0;
          [...tr.children].forEach((td) => {
            if (td.tagName !== 'TD') return;
            if (!td.hasAttribute('data-label') || td.dataset.auto) { td.dataset.label = labels[col] || ''; td.dataset.auto = '1'; }
            if (td.colSpan > 1) td.classList.add('rt-span');
            col += td.colSpan || 1;
          });
        });
      });
    };
    tag();
    const mo = new MutationObserver(tag); mo.observe(root, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [ref]);
}

export default function AdminLayout() {
  useFavicon(); const bodyRef = useRef(null); useResponsiveTables(bodyRef);
  const { user, loading, logout, can } = useAuth(); const [open, setOpen] = useState(false); const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('adm_collapsed') === '1'; } catch { return false; } });
  const toggleMenu = () => { if (window.innerWidth > 900) { const v = !collapsed; setCollapsed(v); try { localStorage.setItem('adm_collapsed', v ? '1' : '0'); } catch { /* ignore */ } } else setOpen(!open); }; const loc = useLocation();
  useEffect(() => { document.body.classList.add('admin'); return () => document.body.classList.remove('admin'); }, []);
  useEffect(() => setOpen(false), [loc.pathname]);
  if (loading) return <div className="p-5 text-center">Loading…</div>;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: loc.pathname }} />;
  const allowed = (it) => (it[5] ? it[5].some((p) => can(p)) : can(it[3]));
  return (
    <div className={`adm-shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className={`adm-side ${open ? 'open' : ''}`}>
        <a className="brand" href="/admin">News<span>Admin</span></a>
        {MENU.map(([group, items]) => { const vis = items.filter(allowed); return vis.length ? <div key={group}><h6>{group}</h6>{vis.map(([to, label, icon, , end]) => <NavLink key={to} to={to} end={!!end || to === '/admin'} className={({ isActive }) => `nav-i ${isActive ? 'active' : ''}`}><span aria-hidden>{icon}</span>{label}</NavLink>)}</div> : null; })}
        <h6>Account</h6><NavLink to="/admin/profile" className={({ isActive }) => `nav-i ${isActive ? 'active' : ''}`}><span>🔑</span>Change password</NavLink>
      </aside>
      <div className="adm-main">
        <div className="adm-top">
          <div><button className="btn btn-sm btn-outline-secondary adm-menu-btn me-2" onClick={toggleMenu} aria-label="Toggle menu" aria-expanded={!collapsed}>☰</button><a href="/" target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-secondary">View site ↗</a></div>
          <div className="d-flex align-items-center gap-3"><span className="small text-end lh-sm"><b>{user.name}</b><br /><span className="text-muted">{user.role_name}</span></span><button className="btn btn-sm btn-outline-danger" onClick={logout}>Logout</button></div>
        </div>
        <div className="adm-body" ref={bodyRef}><Outlet /></div>
      </div>
      <Toaster />
    </div>
  );
}
