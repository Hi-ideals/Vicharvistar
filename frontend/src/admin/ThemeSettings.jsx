import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { toast, toastErr } from './ui';
import { ART_LAYOUTS, COLOR_KEYS, DEFAULT_THEME, FONT_BODY, FONT_HEAD, HEAD_WEIGHTS, HDR_STYLES, FTR_STYLES, HEADER_LAYOUTS, HEX, HOME_LAYOUTS, RANGES, SHADOWS, SIDEBARS, SPACINGS, STRUCT, TEMPLATES, ensureFonts, isDefault, parseTheme } from '../utils/theme';

const GROUPS = [
  ['Brand gradient', 'Buttons, tags, headings underline, ticker and highlights', [['c1', 'Start colour'], ['c2', 'Middle colour'], ['c3', 'End colour']]],
  ['Accent (gold)', 'Active menu item and small highlights', [['gold1', 'Light'], ['gold2', 'Dark']]],
  ['Page', 'Background of the whole site and headings text', [['bg', 'Page background'], ['heading', 'Heading text']]],
  ['Menu bar', 'Main navigation gradient', [['nav1', 'Start'], ['nav2', 'Middle'], ['nav3', 'End']]],
  ['Footer', 'Footer gradient', [['foot1', 'Start'], ['foot2', 'Middle'], ['foot3', 'End']]],
];

function ColorInput({ label, value, onChange }) {
  const [txt, setTxt] = useState(value);
  useEffect(() => setTxt(value), [value]);
  return (
    <div className="th-color">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
      <div className="flex-grow-1"><div className="th-lbl">{label}</div>
        <input className={`form-control form-control-sm ${txt && !HEX.test(txt) ? 'is-invalid' : ''}`} value={txt} maxLength={7} spellCheck={false}
          onChange={(e) => { const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; setTxt(v); if (HEX.test(v)) onChange(v.toLowerCase()); }} /></div>
    </div>
  );
}

function Preview({ t }) {
  const grad = `linear-gradient(120deg, ${t.c1}, ${t.c2} 55%, ${t.c3})`;
  const bodyF = (FONT_BODY.find((f) => f.id === t.fontBody) || FONT_BODY[0]).stack; const headF = (FONT_HEAD.find((f) => f.id === t.fontHead) || FONT_HEAD[0]).stack;
  const sh = { flat: `0 0 0 1px rgba(0,0,0,.14)`, soft: '0 2px 10px rgba(0,0,0,.12)', strong: '0 8px 24px rgba(0,0,0,.28)' }[t.shadow];
  const side = t.sidebar === 'left';
  return (
    <div className="th-prev" style={{ background: t.bg, fontSize: `${t.scale / 100}rem`, fontFamily: bodyF, lineHeight: t.lineHeight / 100 }}>
      <div style={{ background: `linear-gradient(120deg, ${t.nav1}, ${t.nav2} 45%, ${t.nav3})`, borderBottom: `3px solid ${t.gold2}` }} className="th-nav">
        <span>Home</span><span style={{ background: `linear-gradient(135deg, ${t.gold1}, ${t.gold2})`, color: '#2a1a02' }} className="th-act">Karnataka</span><span>Sports</span><span>Business</span>
      </div>
      <div className="th-tick" style={{ background: `linear-gradient(90deg, ${t.c1}, ${t.c2} 50%, ${t.c3})` }}><b>BREAKING</b> Sample headline scrolls here</div>
      <div className="th-body">
        <h6 style={{ color: t.heading, fontFamily: headF, fontWeight: t.headWeight || 700 }}>Top stories<i style={{ background: grad }} /></h6>
        <div className="th-cols" style={{ flexDirection: side ? 'row-reverse' : 'row', gap: t.spacing === 'compact' ? 6 : t.spacing === 'roomy' ? 16 : 10 }}>
        <div className="th-card" style={{ borderRadius: t.radius, boxShadow: sh, flex: 1 }}><div className="th-img" style={{ background: grad }}><em style={{ background: 'rgba(255,255,255,.25)' }}>Special</em></div>
          <div className="th-txt"><b style={{ color: t.heading, fontFamily: headF, fontWeight: t.headWeight || 700 }}>Sample news headline appears like this</b><p>A short summary line for the story.</p>
            <button type="button" style={{ background: grad, borderRadius: t.radius }}>Read more</button></div></div>
        <div className="th-side" style={{ borderRadius: t.radius, boxShadow: sh }}><b style={{ color: t.heading, fontFamily: headF }}>Trending</b><span>1 · Story one</span><span>2 · Story two</span></div></div>
      </div>
      <div className="th-foot" style={{ background: `linear-gradient(135deg, ${t.foot1}, ${t.foot2} 45%, ${t.foot3})` }}>Footer · © 2026</div>
    </div>
  );
}


// Small wireframe of a template: header, menu, ticker and the real home layout, drawn from the template's own values.
function TplThumb({ tpl }) {
  const t = tpl.t; const grad = `linear-gradient(120deg, ${t.c1}, ${t.c2} 55%, ${t.c3})`;
  const navBg = t.sNav === 'dark' ? `linear-gradient(120deg, ${t.nav1}, ${t.nav2} 45%, ${t.nav3})` : t.sNav === 'solid' ? t.nav1 : '#fff';
  const navFg = t.sNav === 'dark' || t.sNav === 'solid' ? '#fff' : '#334155';
  const tick = t.sTicker === 'gradient' ? `linear-gradient(90deg, ${t.c1}, ${t.c2} 50%, ${t.c3})` : t.sTicker === 'solid' ? t.c1 : '#14171c';
  const foot = t.sFooter === 'gradient' ? `linear-gradient(135deg, ${t.foot1}, ${t.foot2} 45%, ${t.foot3})` : t.sFooter === 'solid' ? t.foot1 : '#fff';
  const r = Math.min(t.radius, 10);
  const card = t.sCard === 'flat' ? { background: '#fff', border: '1px solid rgba(0,0,0,.14)' } : t.sCard === 'glass' ? { background: 'rgba(255,255,255,.6)', border: '1px solid rgba(255,255,255,.9)', boxShadow: '0 3px 8px rgba(60,40,140,.25)' }
    : t.sCard === 'brutal' ? { background: '#fff', border: '1.5px solid #000', boxShadow: '2px 2px 0 #000' } : { background: '#fff', boxShadow: '0 2px 6px rgba(0,0,0,.2)' };
  const cr = t.sCard === 'brutal' ? 0 : r;
  const pageBg = t.sCard === 'glass' ? `linear-gradient(135deg, ${t.bg}, ${t.c2}33 55%, ${t.c3}44)` : t.bg;
  const headF = (FONT_HEAD.find((f) => f.id === t.fontHead) || FONT_HEAD[0]).stack;
  const hd = { color: t.heading, fontFamily: headF, fontWeight: t.headWeight || 700 };
  const L = (w = '100%', h = 3, c = '#cbd5e1') => <span className="tw-l" style={{ width: w, height: h, background: c }} />;
  const Img = ({ h = 26, style }) => <div className="tw-img" style={{ height: h, background: grad, borderRadius: Math.max(0, cr - 1), ...style }} />;
  const Card = ({ h = 20, children, style }) => <div className="tw-card" style={{ borderRadius: cr, ...card, ...style }}><Img h={h} />{children || <>{L('85%')}{L('55%')}</>}</div>;
  const Head = () => <div className="tw-h" style={{ ...hd, borderLeft: t.sHead === 'leftbar' ? `2px solid ${t.c1}` : 0, paddingLeft: t.sHead === 'leftbar' ? 3 : 0, borderTop: t.sHead === 'rule' ? `1.5px solid ${t.heading}` : 0, textTransform: t.sHead === 'rule' ? 'uppercase' : 'none' }}>Top stories{t.sHead === 'gradbar' && <u style={{ background: grad }} />}</div>;
  const wire = {
    classic: <><Head /><div className="tw-g" style={{ gridTemplateColumns: '2fr 1fr' }}><Card h={36} /><div className="tw-col">{L()}{L('80%')}{L()}{L('70%')}{L()}</div></div><div className="tw-g" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginTop: 4 }}><Card h={12} /><Card h={12} /><Card h={12} /></div></>,
    magazine: <><div className="tw-g" style={{ gridTemplateColumns: '2fr 1fr' }}><Img h={46} style={{ borderRadius: cr }} /><div className="tw-col" style={{ gap: 3 }}><Img h={21} style={{ borderRadius: cr }} /><Img h={21} style={{ borderRadius: cr }} /></div></div><div className="tw-g" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginTop: 4 }}><Card h={14} /><Card h={14} /><Card h={14} /></div></>,
    newspaper: <><div className="tw-g" style={{ gridTemplateColumns: '1fr 2fr 1fr' }}><div className="tw-col rule">{L('100%', 2, t.heading)}{L()}{L('80%')}{L()}{L('70%')}{L()}</div><div className="tw-col rule"><Img h={34} style={{ borderRadius: cr }} />{L('90%', 4, t.heading)}{L()}{L('70%')}</div><div className="tw-col rule">{L('100%', 2, t.heading)}{L()}{L('80%')}{L()}{L('70%')}{L()}</div></div></>,
    blog: <div className="tw-blog">{[0, 1, 2].map((k) => <div className="tw-row" key={k}><Img h={20} style={{ width: '38%', flex: 'none', borderRadius: cr }} /><div className="tw-col" style={{ flex: 1 }}>{L('90%', 4, t.heading)}{L()}{L('60%')}</div></div>)}</div>,
    tiles: <div className="tw-bento"><Img style={{ gridColumn: 'span 2', gridRow: 'span 2', height: '100%', borderRadius: cr }} /><Img h="100%" style={{ borderRadius: cr, opacity: .85 }} /><Img h="100%" style={{ borderRadius: cr, opacity: .7 }} /><Img h="100%" style={{ borderRadius: cr, opacity: .6 }} /><Img h="100%" style={{ borderRadius: cr, opacity: .8 }} /></div>,
    portal: <><div className="tw-g" style={{ gridTemplateColumns: '2fr 1fr' }}><Img h={30} style={{ borderRadius: cr }} /><div className="tw-col">{L()}{L('80%')}{L()}{L('70%')}</div></div><div className="tw-g" style={{ gridTemplateColumns: 'repeat(4,1fr)', margin: '3px 0' }}>{[0, 1, 2, 3].map((k) => <Img key={k} h={10} style={{ borderRadius: cr }} />)}</div><div className="tw-g" style={{ gridTemplateColumns: '1fr 1fr 0.6fr' }}><div className="tw-box" style={{ borderTop: `2px solid ${t.c1}`, borderRadius: cr }}>{L()}{L('70%')}</div><div className="tw-box" style={{ borderTop: `2px solid ${t.c1}`, borderRadius: cr }}>{L()}{L('70%')}</div><div className="tw-box" style={{ borderRadius: cr }}>{L()}{L('60%')}</div></div></>,
  }[t.homeLayout];
  const logoJust = t.headerLayout === 'left' ? 'flex-start' : 'center';
  return (
    <div className="tt" style={{ background: pageBg }}>
      <div className="tt-mast" style={{ background: t.sMast === 'plain' ? '#fff' : '#fff5f8', justifyContent: logoJust, borderTop: t.headerLayout === 'nameplate' ? '3px double #111' : 0 }}>
        <b style={{ background: grad, width: t.headerLayout === 'nameplate' ? 54 : 34, height: t.headerLayout === 'nameplate' ? 9 : 6 }} />{t.headerLayout === 'left' && <><i /><i /></>}
      </div>
      <div className="tt-nav" style={{ background: navBg, color: navFg, borderBottom: t.sNav === 'light' ? `2px solid ${t.c1}` : t.sNav === 'line' ? '1px solid #cbd5e1' : `2px solid ${t.gold2}` }}>
        <i /><i /><i style={t.sNav === 'line' ? { boxShadow: `inset 0 -2px 0 ${t.c1}`, background: 'none' } : t.sNav === 'light' ? { background: grad } : { background: `linear-gradient(135deg, ${t.gold1}, ${t.gold2})` }} /><i />
      </div>
      <div className="tt-tick" style={{ background: tick }} />
      <div className={`tt-body ${t.artLayout === 'wide' ? '' : ''}`}>{wire}</div>
      <div className="tt-foot" style={{ background: foot, borderTop: t.sFooter === 'light' ? `2px solid ${t.c1}` : 0 }} />
    </div>
  );
}

// Mini picture of a header or footer design, drawn in the current theme colours.
const HSPEC = { h01: { mb: 'w', nb: 'w', shape: 'text', ctr: 1, line: 1 }, h02: { mb: 'w', nb: 'w', shape: 'pill' }, h03: { mb: 'g', nb: 'g', shape: 'tab' }, h04: { mb: 'w', nb: 'w', shape: 'text', top: 1 }, h05: { mb: 'd', nb: 'w', shape: 'block' },
  h06: { mb: 'w', nb: 'dk', shape: 'text', slim: 1 }, h07: { mb: 'w', nb: 'w', shape: 'pill', float: 1 }, h08: { mb: 'gr', nb: 'k', shape: 'block' }, h09: { mb: 'w', nb: 'w', shape: 'text', dbl: 1, ctr: 1 }, h10: { mb: 'w', nb: 'dk', shape: 'pill', bar: 1 },
  h11: { mb: 'w', nb: 'c', shape: 'block' }, h12: { mb: 'w', nb: 'w', shape: 'text', glow: 1 }, h13: { mb: 'w', nb: 'w', shape: 'text', left: 1 }, h14: { mb: 'w', nb: 'w', shape: 'outline' }, h15: { mb: 'g', nb: 'dk', shape: 'text', tall: 1 } };
const FSPEC = { f01: { bg: 'w', cols: [3, 2, 2, 3], top: 'line' }, f02: { bg: 'k', cols: [3, 2, 2, 3], top: 'grad' }, f03: { bg: 'g', cols: [1], ctr: 1 }, f04: { bg: 'dk', cols: [5, 3] }, f05: { bg: 'dk', cols: [3, 2, 2, 3], round: 1 }, f06: { bg: 'dk', cols: [3, 2, 2, 3], card: 1 },
  f07: { bg: 'w', cols: [3, 2, 2, 3], top: 'dbl' }, f08: { bg: 'c', cols: [3, 2, 2, 3] }, f09: { bg: 'k', cols: [3, 2, 2, 3], cell: 1 }, f10: { bg: 'dk', cols: [3, 2, 2, 3], slim: 1 }, f11: { bg: 'dk', cols: [1], stack: 1 }, f12: { bg: 'g', cols: [3, 2, 2, 3] },
  f13: { bg: 'dk', cols: [6, 2, 2, 3] }, f14: { bg: 'w', cols: [3, 2, 2, 3], div: 1, top: 'line' }, f15: { bg: 'n', cols: [3, 2, 2, 3], round: 1, gold: 1 } };
function HfThumb({ id, kind, t }) {
  const grad = `linear-gradient(120deg, ${t.c1}, ${t.c2} 55%, ${t.c3})`; const dk = `linear-gradient(120deg, ${t.nav1}, ${t.nav2} 50%, ${t.nav3})`;
  const bgOf = (k) => ({ w: '#fff', g: '#e8ebf1', d: dk, dk, k: '#14171c', gr: grad, c: t.c1, n: '#0b1b3a' }[k] || '#fff');
  const L = (w, c, h = 3) => <span style={{ display: 'block', width: w, height: h, borderRadius: 2, background: c }} />;
  if (kind === 'h') {
    const p = HSPEC[id] || {}; const dark = ['d', 'dk', 'k', 'gr', 'c'].includes(p.mb); const ndark = ['d', 'dk', 'k', 'gr', 'c'].includes(p.nb);
    const links = [0, 1, 2, 3, 4].map((k) => {
      const on = k === 1; const base = { height: 7, borderRadius: p.shape === 'pill' ? 7 : p.shape === 'tab' ? '3px 3px 0 0' : 1, width: 14 };
      if (p.shape === 'pill') return <i key={k} style={{ ...base, background: on ? t.c1 : ndark ? 'rgba(255,255,255,.25)' : '#e5e7eb' }} />;
      if (p.shape === 'tab') return <i key={k} style={{ ...base, background: on ? '#fff' : 'rgba(255,255,255,.6)', boxShadow: on ? `0 -2px 0 ${t.c1} inset` : 'none' }} />;
      if (p.shape === 'block') return <i key={k} style={{ ...base, borderRadius: 0, height: 9, background: on ? (p.nb === 'c' ? '#fff' : t.gold2) : 'transparent', boxShadow: on ? 'none' : `inset 0 0 0 20px ${ndark ? 'rgba(255,255,255,.22)' : '#d1d5db'}`, opacity: on ? 1 : .6 }} />;
      if (p.shape === 'outline') return <i key={k} style={{ ...base, background: on ? t.c1 : 'transparent', border: `1px solid ${on ? t.c1 : '#9ca3af'}` }} />;
      return <i key={k} style={{ ...base, height: 3, borderRadius: 0, marginTop: 2, background: ndark ? '#fff' : '#94a3b8', boxShadow: on ? `0 3px 0 ${t.c1}` : 'none', opacity: on ? 1 : .7 }} />;
    });
    return (
      <div className="hft" style={{ background: '#f5f6f8' }}>
        {p.top && <div style={{ height: 5, background: grad }} />}
        <div style={{ margin: p.float ? '4px 4px 0' : 0, borderRadius: p.float ? '6px 6px 0 0' : 0, boxShadow: p.float ? '0 2px 5px rgba(0,0,0,.2)' : 'none', background: bgOf(p.mb), borderTop: p.dbl ? '3px double #111' : 0, padding: p.tall ? '16px 8px' : p.slim ? '3px 8px' : '8px 8px', display: 'flex', alignItems: 'center', justifyContent: p.left ? 'flex-start' : 'center', gap: 6 }}>
          <b style={{ display: 'block', width: p.tall ? 60 : p.slim ? 22 : 40, height: p.tall ? 12 : p.slim ? 5 : 8, borderRadius: 3, background: dark ? '#fff' : grad }} />
          {p.left && <><span style={{ width: 2, height: 12, background: t.c1 }} />{L(24, '#cbd5e1')}</>}
        </div>
        <div style={{ margin: p.float ? '0 4px' : 0, borderRadius: p.float ? '0 0 6px 6px' : 0, boxShadow: p.float ? '0 2px 5px rgba(0,0,0,.2)' : 'none', background: p.bar ? 'transparent' : bgOf(p.nb), padding: p.bar ? '3px 8px' : p.slim ? '2px 8px' : '4px 8px', borderBottom: p.glow ? 0 : p.dbl ? '3px double #111' : p.nb === 'w' ? '1px solid #e5e7eb' : `2px solid ${t.gold2}` }}>
          <div style={{ display: 'flex', gap: 4, justifyContent: p.left ? 'flex-start' : 'center', alignItems: 'center', background: p.bar ? dk : 'none', borderRadius: 99, padding: p.bar ? '3px 8px' : 0 }}>{links}</div>
          {p.glow && <div style={{ height: 3, margin: '4px -8px -4px', background: grad, boxShadow: `0 0 6px ${t.c2}` }} />}
        </div>
        <div style={{ padding: 8, display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 4 }}><div style={{ height: 30, borderRadius: 4, background: grad, opacity: .35 }} /><div>{L('100%', '#cbd5e1')}<div style={{ height: 4 }} />{L('80%', '#cbd5e1')}</div></div>
      </div>
    );
  }
  const p = FSPEC[id] || {}; const dark = !['w', 'g'].includes(p.bg); const fg = dark ? 'rgba(255,255,255,.75)' : '#94a3b8'; const hd = p.gold ? '#f6c453' : dark ? '#fff' : t.c1;
  const bg = p.bg === 'dk' ? `linear-gradient(135deg, ${t.foot1}, ${t.foot2} 50%, ${t.foot3})` : bgOf(p.bg);
  return (
    <div className="hft hft-f" style={{ background: p.card ? '#f5f6f8' : '#f5f6f8' }}>
      <div style={{ flex: 1 }}><div style={{ padding: 8 }}>{L('60%', '#cbd5e1')}<div style={{ height: 4 }} />{L('85%', '#e2e8f0')}</div></div>
      <div style={{ padding: p.card ? 4 : 0 }}>
        <div style={{ background: bg, borderRadius: p.card ? 8 : p.round ? '12px 12px 0 0' : 0, borderTop: p.top === 'line' ? `3px solid ${t.c1}` : p.top === 'dbl' ? '4px double #111' : p.top === 'grad' ? `3px solid ${t.c2}` : p.gold ? '2px solid #f2a31b' : 0, padding: p.slim ? '4px 8px' : '8px 8px 4px' }}>
          <div style={{ display: p.stack || p.cols.length === 1 ? 'flex' : 'grid', flexDirection: 'column', alignItems: p.ctr ? 'center' : 'stretch', gridTemplateColumns: p.cols.map((c) => `${c}fr`).join(' '), gap: p.div ? 0 : 5 }}>
            {(p.cols.length === 1 ? [0, 1, 2] : p.cols).map((c, k) => (
              <div key={k} style={{ padding: p.div ? '0 4px' : p.cell ? 3 : 0, borderLeft: p.div && k ? '1px solid #cbd5e1' : 0, background: p.cell ? 'rgba(255,255,255,.12)' : 'none', borderRadius: 3, textAlign: p.ctr ? 'center' : 'left' }}>
                {L(p.ctr ? 22 : '45%', hd, 3)}<div style={{ height: 2 }} />{L(p.ctr ? 36 : '90%', fg, 2)}<div style={{ height: 2 }} />{L(p.ctr ? 28 : '70%', fg, 2)}
              </div>))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5, paddingTop: 3, borderTop: `1px solid ${dark ? 'rgba(255,255,255,.25)' : '#e2e8f0'}` }}>{L(30, fg, 2)}{L(18, fg, 2)}</div>
        </div>
      </div>
    </div>
  );
}

export default function ThemeSettings() {
  const qc = useQueryClient(); const [t, setT] = useState(null); const [busy, setBusy] = useState(false);
  const { data } = useQuery({ queryKey: ['admin-settings'], queryFn: () => api.get('/admin/settings').then((r) => r.data.data) });
  useEffect(() => { if (data) setT(parseTheme(data.theme_config)); }, [data]);
  useEffect(() => { if (t) ensureFonts(t); }, [t && t.fontBody, t && t.fontHead]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!t) return <div>Loading…</div>;
  const set = (k, v) => setT({ ...t, [k]: v });
  const save = async (value) => {
    setBusy(true);
    try { await api.put('/admin/settings', { theme_config: value }); toast(value ? 'Theme saved. Refresh the website to see it.' : 'Theme reset to default'); qc.invalidateQueries({ queryKey: ['admin-settings'] }); qc.invalidateQueries({ queryKey: ['settings'] }); }
    catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  const reset = () => { if (window.confirm('Reset the website theme to the default design?')) { setT({ ...DEFAULT_THEME }); save(''); } };
    return (<>
    <div className="d-flex align-items-center mb-3 flex-wrap gap-2"><h4 className="m-0 me-auto">Theme settings</h4>
      <button className="btn btn-outline-secondary" disabled={busy} onClick={reset}>Reset to default</button>
      <button className="btn btn-danger" disabled={busy} onClick={() => save(isDefault(t) ? '' : JSON.stringify(t))}>{busy ? 'Saving…' : 'Save theme'}</button></div>
    <p className="text-muted small">Changes how the public website looks: colours, background, text size, fonts and layout. The admin panel keeps its own look. Use the preview to check before saving.</p>

    <div className="panel mb-3"><h5>Design templates</h5>
      <div className="small text-muted mb-2">Pick a complete, different design for the public website: home page layout, header, colours, fonts and styles. You can still adjust everything below afterwards, then click <b>Save theme</b>.</div>
      <div className="th-tpls">{TEMPLATES.map((p) => (
        <button type="button" key={p.id} className={`th-tpl ${t.template === p.id ? 'on' : ''}`} onClick={() => setT({ ...p.t, scale: t.scale, hdrStyle: t.hdrStyle, ftrStyle: t.ftrStyle })} aria-pressed={t.template === p.id}>
          <TplThumb tpl={p} /><b>{p.name}</b><span>{p.desc}</span>{t.template === p.id && <em>Selected</em>}</button>))}</div></div>

    <div className="panel mb-3"><h5>Header designs</h5>
      <div className="small text-muted mb-2">15 header and menu designs, shown in your current colours. They work with any template above. Choose <b>Template default</b> to keep the template's own header.</div>
      <div className="th-hf"><button type="button" className={`th-hfb ${!t.hdrStyle ? 'on' : ''}`} onClick={() => set('hdrStyle', '')}><span className="hft hft-none">Template<br />default</span><b>Template default</b><span>Keep the template's header</span></button>
        {HDR_STYLES.map(([id, name, desc]) => <button type="button" key={id} className={`th-hfb ${t.hdrStyle === id ? 'on' : ''}`} onClick={() => set('hdrStyle', id)}><HfThumb id={id} kind="h" t={t} /><b>{name}</b><span>{desc}</span></button>)}</div></div>

    <div className="panel mb-3"><h5>Footer designs</h5>
      <div className="small text-muted mb-2">15 footer designs. Choose <b>Template default</b> to keep the template's own footer.</div>
      <div className="th-hf"><button type="button" className={`th-hfb ${!t.ftrStyle ? 'on' : ''}`} onClick={() => set('ftrStyle', '')}><span className="hft hft-none">Template<br />default</span><b>Template default</b><span>Keep the template's footer</span></button>
        {FTR_STYLES.map(([id, name, desc]) => <button type="button" key={id} className={`th-hfb ${t.ftrStyle === id ? 'on' : ''}`} onClick={() => set('ftrStyle', id)}><HfThumb id={id} kind="f" t={t} /><b>{name}</b><span>{desc}</span></button>)}</div></div>

    <div className="row g-3">
      <div className="col-xl-7"><div className="row g-3">
        {GROUPS.map(([g, hint, items]) => <div className="col-md-6" key={g}><div className="panel h-100"><h5>{g}</h5><div className="small text-muted mb-2">{hint}</div>
          {items.map(([k, l]) => <ColorInput key={k} label={l} value={t[k]} onChange={(v) => set(k, v)} />)}</div></div>)}
        <div className="col-md-6"><div className="panel h-100"><h5>Text size</h5><div className="small text-muted mb-2">Makes all website text smaller or larger.</div>
          <label className="form-label">Size: <b>{t.scale}%</b></label>
          <input type="range" className="form-range" min="90" max="125" step="5" value={t.scale} onChange={(e) => set('scale', Number(e.target.value))} />
          <div className="d-flex justify-content-between small text-muted"><span>Smaller</span><span>Default 100%</span><span>Larger</span></div></div></div>
        <div className="col-md-6"><div className="panel h-100"><h5>Layout & style options</h5><div className="small text-muted mb-2">Choose the page layouts, then fine-tune each part.</div>
          <label className="form-label">Home page layout</label>
          <select className="form-select mb-2" value={t.homeLayout} onChange={(e) => set('homeLayout', e.target.value)}>{HOME_LAYOUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <label className="form-label">Header layout</label>
          <select className="form-select mb-2" value={t.headerLayout} onChange={(e) => set('headerLayout', e.target.value)}>{HEADER_LAYOUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <label className="form-label">Article page layout</label>
          <select className="form-select mb-2" value={t.artLayout} onChange={(e) => set('artLayout', e.target.value)}>{ART_LAYOUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          {Object.entries(STRUCT).map(([k, [label, opts]]) => <div key={k}><label className="form-label">{label}</label>
            <select className="form-select mb-2" value={t[k]} onChange={(e) => set(k, e.target.value)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>)}</div></div>
        <div className="col-md-6"><div className="panel h-100"><h5>Typography</h5><div className="small text-muted mb-2">Fonts and spacing of the text.</div>
          <label className="form-label">Body font</label>
          <select className="form-select mb-2" value={t.fontBody} onChange={(e) => set('fontBody', e.target.value)}>{FONT_BODY.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
          <label className="form-label">Heading font</label>
          <select className="form-select mb-2" value={t.fontHead} onChange={(e) => set('fontHead', e.target.value)}>{FONT_HEAD.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
          <label className="form-label">Heading weight</label>
          <select className="form-select mb-2" value={t.headWeight} onChange={(e) => set('headWeight', Number(e.target.value))}>{HEAD_WEIGHTS.map(([w, l]) => <option key={w} value={w}>{l}</option>)}</select>
          <label className="form-label">Line spacing: <b>{(t.lineHeight / 100).toFixed(2)}</b></label>
          <input type="range" className="form-range" min="140" max="200" step="5" value={Math.min(200, Math.max(140, t.lineHeight))} onChange={(e) => set('lineHeight', Number(e.target.value))} /></div></div>
        <div className="col-md-6"><div className="panel h-100"><h5>Layout</h5><div className="small text-muted mb-2">Page width, roundness, shadows and spacing.</div>
          <label className="form-label">Content width: <b>{t.width}px</b></label>
          <input type="range" className="form-range" min="1100" max="1500" step="20" value={Math.min(1500, Math.max(1100, t.width))} onChange={(e) => set('width', Number(e.target.value))} />
          <label className="form-label">Corner roundness: <b>{t.radius}px</b></label>
          <input type="range" className="form-range" min="0" max="30" step="1" value={t.radius} onChange={(e) => set('radius', Number(e.target.value))} />
          <label className="form-label">Shadows</label>
          <select className="form-select mb-2" value={t.shadow} onChange={(e) => set('shadow', e.target.value)}>{SHADOWS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <label className="form-label">Spacing between blocks</label>
          <select className="form-select mb-2" value={t.spacing} onChange={(e) => set('spacing', e.target.value)}>{SPACINGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <label className="form-label">Sidebar position (article and home pages)</label>
          <select className="form-select" value={t.sidebar} onChange={(e) => set('sidebar', e.target.value)}>{SIDEBARS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div></div>
      </div></div>
      <div className="col-xl-5"><div className="panel th-sticky"><h5>Live preview</h5><Preview t={t} /></div></div>
    </div>
  </>);
}
