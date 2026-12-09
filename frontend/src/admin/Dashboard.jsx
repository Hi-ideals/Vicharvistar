import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { useAuth } from '../store/AuthContext';
import ViewsChart from './ViewsChart';
import { StatusBadge, dt } from './ui';

const TONES = { 'Total blogs': ['blue', '📰'], Published: ['green', '✅'], Drafts: ['slate', '📝'], Scheduled: ['amber', '⏰'], 'Awaiting approval': ['orange', '⏳'], 'Page views': ['purple', '👁'], Categories: ['teal', '🗂'], Users: ['indigo', '👥'], Reporters: ['rose', '🎙'], Subscribers: ['cyan', '✉'], 'Pending comments': ['pink', '💬'], Districts: ['lime', '📍'] };
const Stat = ({ n, l, to }) => { const [tone, ic] = TONES[l] || ['blue', '•']; const body = <div className={`stat tone-${tone}`}><span className="ico" aria-hidden="true">{ic}</span><div className="n">{Number(n ?? 0).toLocaleString('en-IN')}</div><div className="l">{l}</div></div>; return to ? <Link to={to} className="text-decoration-none text-reset">{body}</Link> : body; };

export default function Dashboard() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({ queryKey: ['dash'], queryFn: () => api.get('/admin/dashboard/stats').then((r) => r.data.data), refetchInterval: 60000 });
  if (isLoading || !data) return <div>Loading dashboard…</div>;
  const d = data; const max = Math.max(1, ...d.daily_views.map((x) => x.views));
  return (
    <>
      <h4 className="mb-3">Welcome, {user.name}</h4>
      <div className="row g-3 mb-3">
        {[['Total blogs', d.news.total, '/admin/news'], ['Published', d.news.published, '/admin/news?status=published'], ['Drafts', d.news.draft, '/admin/news?status=draft'], ['Scheduled', d.news.scheduled, '/admin/news?status=scheduled'],
          ['Awaiting approval', d.news.pending, '/admin/news?status=pending'], ['Page views', d.totals.page_views], ['Categories', d.totals.categories, '/admin/categories'], ['Users', d.totals.users, '/admin/users'], ['Reporters', d.totals.reporters, '/admin/reporters'],
          ['Subscribers', d.totals.subscribers], ['Pending comments', d.totals.pending_comments, '/admin/comments'], ['Districts', d.totals.districts, '/admin/districts']].map(([l, n, to]) => <div key={l} className="col-6 col-md-4 col-xl-2"><Stat l={l} n={n} to={to} /></div>)}
      </div>
      <div className="row g-3">
        <div className="col-lg-7"><div className="panel"><h5>Page views — last 14 days</h5>
          <ViewsChart rows={d.daily_views} days={14} /></div></div>
        <div className="col-lg-5"><div className="panel"><h5>Blogs by category</h5>
          {d.news_by_category.map((c) => <div key={c.name} className="d-flex align-items-center gap-2 mb-1"><span className="small" style={{ width: 120 }}>{c.name}</span><div className="flex-grow-1 bg-light rounded"><div style={{ width: `${(c.total / d.news_by_category[0].total) * 100}%`, background: '#c8102e', height: 10, borderRadius: 4 }} /></div><b className="small">{c.total}</b></div>)}
          {!d.news_by_category.length && <p className="text-muted m-0">No blogs yet.</p>}</div></div>
        <div className="col-lg-6"><div className="panel"><h5>Popular articles</h5><table className="table table-sm mb-0"><tbody>{d.popular.map((p) => <tr key={p.id}><td><Link to={`/admin/news/${p.id}`}>{p.title}</Link></td><td className="text-end text-muted">{p.views} views</td></tr>)}</tbody></table>{!d.popular.length && <p className="text-muted m-0">Nothing published yet.</p>}</div></div>
        <div className="col-lg-6"><div className="panel"><h5>Advertisement performance</h5>
          <table className="table table-sm mb-0"><thead><tr><th>Ad</th><th>Position</th><th className="text-end">Impr.</th><th className="text-end">Clicks</th><th className="text-end">CTR</th></tr></thead><tbody>{d.ads.map((a) => <tr key={a.id}><td>{a.title}{!a.is_active && <span className="badge bg-secondary ms-1">off</span>}</td><td>{a.position}</td><td className="text-end">{a.impressions}</td><td className="text-end">{a.clicks}</td><td className="text-end">{a.ctr}%</td></tr>)}</tbody></table>
          {!d.ads.length && <p className="text-muted m-0">No advertisements yet.</p>}</div></div>
        <div className="col-12"><div className="panel"><h5>Recent activity</h5><table className="table table-sm mb-0"><tbody>{d.recent.map((r) => <tr key={r.id}><td><Link to={`/admin/news/${r.id}`}>{r.title}</Link></td><td><StatusBadge s={r.status} /></td><td className="text-muted">{r.created_by_name}</td><td className="text-muted text-end">{dt(r.created_at)}</td></tr>)}</tbody></table></div></div>
      </div>
    </>
  );
}
