import { useEffect, useRef, useState } from 'react';
import { useFavicon, useSettings } from '../hooks';
import { mediaUrl } from '../services/api';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { Toaster } from './ui';
import '../styles/admin.css';
import '../styles/admin-3d.css';
import 'bootstrap/dist/css/bootstrap.min.css';
import '../styles/admin-vivid.css';

const MENU = [
  ['Overview', [['/admin', 'Dashboard', 'dashboard', 'read', true]]],
  ['Content', [['/admin/news', 'Blogs', 'news', 'read'], ['/admin/breaking', 'Breaking blog', 'bolt', 'publish'], ['/admin/categories', 'Categories', 'folder', 'read'], ['/admin/districts', 'Districts', 'pin', 'read'],
    ['/admin/videos', 'Videos', 'video', 'read'], ['/admin/galleries', 'Photo galleries', 'image', 'read'], ['/admin/pages', 'Pages', 'page', 'read'], ['/admin/media', 'Media library', 'library', 'read'], ['/admin/comments', 'Comments', 'comment', 'approve', false, ['approve', 'publish']]]],
  ['Site', [['/admin/navigation', 'Navigation menu', 'menu', 'publish'], ['/admin/ads', 'Advertisements', 'megaphone', 'manage_ads'], ['/admin/popups', 'Popups', 'popup', 'manage_ads'], ['/admin/seo', 'SEO', 'search', 'manage_settings'], ['/admin/settings', 'Website settings', 'gear', 'manage_settings'], ['/admin/theme', 'Theme settings', 'palette', 'manage_settings'], ['/admin/backups', 'Backups', 'backup', 'manage_settings']]],
  ['People', [['/admin/reporters', 'Reporters', 'mic', 'manage_users'], ['/admin/users', 'Users & roles', 'users', 'manage_users'], ['/admin/subscribers', 'Subscribers', 'mail', 'manage_settings'], ['/admin/audit', 'Audit logs', 'log', 'manage_settings']]],
];

// Line icons (24x24, stroke) so every menu entry looks consistent. Keys match the 3rd item of each MENU row.
const ICONS = {
  dashboard: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  news: 'M4 4h13v16H6a2 2 0 0 1-2-2zM17 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h5',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  pin: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  video: 'M3 6h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3zM17 10l4-2v8l-4-2',
  image: 'M4 4h16v16H4zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM20 16l-5-5-9 9',
  page: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  library: 'M3 7h18v13H3zM3 7l3-4h12l3 4M9 12h6',
  comment: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  menu: 'M4 6h16M4 12h16M4 18h10',
  megaphone: 'M3 11v3l12 5V6zM15 8a4 4 0 0 1 0 8M6 15l1 5h3l-1-4',
  popup: 'M4 5h16v14H4zM4 9h16M8 7h.01M11 7h.01',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .5-1.5-1.5.5-2-3-1-1 2h-2l-1-2-3 1 .5 2L6 8.5 4 8l-1 3 2 1v1l-2 1 1 3 2-.5L7.5 18l-.5 2 3 1 1-2h2l1 2 3-1-.5-2 1.5-1.5 2 .5 1-3-2-1z',
  backup: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3M9 21h6',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-3.3 3.1-6 7-6s7 2.7 7 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.3c2.3.8 4 2.6 4 5.7',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  log: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  palette: 'M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.2-1.6-.4-1 .2-2.1 1.4-2.1H17a4 4 0 0 0 4-4c0-5-4-10.3-9-10.3zM7.5 12a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM10 8a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM15 8a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  key: 'M14 10a4 4 0 1 0-3.9 4L11 15l2 .5.5 2 2 .5.5 2h3v-3l-5.5-5.5A4 4 0 0 0 14 10zM8 8h.01',
};
function Ico({ n }) {
  return <svg className="ico-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[n] || ICONS.page} /></svg>;
}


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
  useFavicon(); const { data: site } = useSettings(); const siteName = (site && (site.site_name_en || site.site_name_kn)) || 'Blog'; const logoSrc = site && site.logo ? mediaUrl(site.logo) : null; const bodyRef = useRef(null); useResponsiveTables(bodyRef);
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
        <a className="brand" href="/admin">{logoSrc ? <span className="brand-logo"><img src={logoSrc} alt={siteName} /></span> : <>Blog<span>Admin</span></>}{logoSrc && <small className="brand-sub">Admin panel</small>}</a>
        {MENU.map(([group, items]) => { const vis = items.filter(allowed); return vis.length ? <div key={group}><h6>{group}</h6>{vis.map(([to, label, icon, , end]) => <NavLink key={to} to={to} end={!!end || to === '/admin'} className={({ isActive }) => `nav-i ${isActive ? 'active' : ''}`}><span className="nav-ico"><Ico n={icon} /></span>{label}</NavLink>)}</div> : null; })}
        <h6>Account</h6><NavLink to="/admin/profile" className={({ isActive }) => `nav-i ${isActive ? 'active' : ''}`}><span className="nav-ico"><Ico n="key" /></span>Change password</NavLink>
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
