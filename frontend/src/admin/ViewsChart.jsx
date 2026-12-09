import { useMemo, useState } from 'react';

// Fills missing days with 0 so the trend is continuous (server returns only days that had views).
function buildSeries(rows, days) {
  const map = new Map((rows || []).map((r) => [String(r.day).slice(0, 10), Number(r.views)]));
  const out = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    out.push({ key, label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }), v: map.get(key) || 0 });
  }
  return out;
}
const niceMax = (m) => { const raw = Math.max(m, 4) / 4; const p = 10 ** Math.floor(Math.log10(raw)); const f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p * 4; };

export default function ViewsChart({ rows, days = 14 }) {
  const data = useMemo(() => buildSeries(rows, days), [rows, days]);
  const [hi, setHi] = useState(null);
  const W = 720; const H = 260; const L = 44; const R = 16; const T = 16; const B = 34;
  const iw = W - L - R; const ih = H - T - B;
  const max = niceMax(Math.max(...data.map((d) => d.v), 1));
  const x = (i) => L + (data.length === 1 ? iw / 2 : (i * iw) / (data.length - 1));
  const y = (v) => T + ih - (v / max) * ih;
  const pts = data.map((d, i) => [x(i), y(d.v)]);
  // smooth monotone-ish path (Catmull-Rom → Bezier, clamped to avoid dipping below 0)
  const path = pts.map((p, i) => {
    if (i === 0) return `M${p[0]},${p[1]}`;
    const p0 = pts[i - 2] || pts[i - 1]; const p1 = pts[i - 1]; const p3 = pts[i + 1] || p;
    const c1y = Math.min(T + ih, Math.max(T, p1[1] + (p[1] - p0[1]) / 6)); const c2y = Math.min(T + ih, Math.max(T, p[1] - (p3[1] - p1[1]) / 6));
    return `C${p1[0] + (p[0] - p0[0]) / 6},${c1y} ${p[0] - (p3[0] - p1[0]) / 6},${c2y} ${p[0]},${p[1]}`;
  }).join(' ');
  const area = `${path} L${x(data.length - 1)},${T + ih} L${x(0)},${T + ih} Z`;
  const ticks = [0, 1, 2, 3, 4].map((k) => (max / 4) * k);
  const total = data.reduce((a, d) => a + d.v, 0);
  const peak = data.reduce((a, d) => (d.v > a.v ? d : a), data[0]);
  const avg = Math.round(total / data.length);
  const h = hi == null ? null : data[hi];
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHi(Math.max(0, Math.min(data.length - 1, Math.round(((px - L) / iw) * (data.length - 1)))));
  };
  return (
    <div className="vchart">
      <div className="vc-stats">
        <div><b>{total.toLocaleString('en-IN')}</b><span>Total views</span></div>
        <div><b>{avg.toLocaleString('en-IN')}</b><span>Daily average</span></div>
        <div><b>{peak.v.toLocaleString('en-IN')}</b><span>Peak · {peak.label}</span></div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Page views for the last ${days} days. Total ${total}.`} onMouseMove={onMove} onMouseLeave={() => setHi(null)} onTouchMove={(e) => onMove(e.touches[0] && { currentTarget: e.currentTarget, clientX: e.touches[0].clientX })}>
        <defs>
          <linearGradient id="vcFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dc1f3d" stopOpacity=".35" /><stop offset="1" stopColor="#dc1f3d" stopOpacity="0" /></linearGradient>
          <filter id="vcGlow" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#dc1f3d" floodOpacity=".35" /></filter>
        </defs>
        {ticks.map((t) => (
          <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="vc-grid" /><text x={L - 8} y={y(t) + 4} textAnchor="end" className="vc-axis">{Math.round(t)}</text></g>
        ))}
        <path d={area} fill="url(#vcFill)" />
        <path d={path} className="vc-line" filter="url(#vcGlow)" />
        {data.map((d, i) => ((data.length - 1 - i) % (days > 10 ? 2 : 1) === 0) && <text key={d.key} x={x(i)} y={H - 10} textAnchor="middle" className="vc-axis">{d.label}</text>)}
        {data.map((d, i) => <circle key={d.key} cx={x(i)} cy={y(d.v)} r={hi === i ? 6 : 3.5} className={`vc-dot ${hi === i ? 'on' : ''}`} />)}
        {h && (
          <g>
            <line x1={x(hi)} x2={x(hi)} y1={T} y2={T + ih} className="vc-cross" />
            <g transform={`translate(${Math.min(Math.max(x(hi) - 48, L), W - R - 96)},${Math.max(y(h.v) - 50, 2)})`}>
              <rect width="96" height="40" rx="8" className="vc-tip" />
              <text x="48" y="16" textAnchor="middle" className="vc-tip-t">{h.label}</text>
              <text x="48" y="33" textAnchor="middle" className="vc-tip-v">{h.v.toLocaleString('en-IN')} views</text>
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}
