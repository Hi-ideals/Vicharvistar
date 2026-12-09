// Theme settings shared by the admin "Theme settings" screen and the public site.
export const DEFAULT_THEME = {
  c1: '#c8102e', c2: '#e0357a', c3: '#6d28d9', gold1: '#ffd166', gold2: '#f2a31b',
  bg: '#f5f6f8', heading: '#14171c',
  nav1: '#1a1040', nav2: '#4a1273', nav3: '#a3123f',
  foot1: '#1a1040', foot2: '#3d1166', foot3: '#8e1239',
  scale: 100,
  // typography
  fontBody: 'default', fontHead: 'default', lineHeight: 170, headWeight: 0,
  // layout
  width: 1240, radius: 14, shadow: 'soft', spacing: 'normal', sidebar: 'right',
  // design template + structural style (see public-templates.css)
  homeLayout: 'classic', headerLayout: 'classic', artLayout: 'sidebar', hdrStyle: '', ftrStyle: '',
  template: 'vivid', sNav: 'dark', sCard: '3d', sHead: 'gradbar', sTicker: 'gradient', sFooter: 'gradient', sMast: 'tint',
};
export const HOME_LAYOUTS = [['classic', 'Classic: slider and sidebar'], ['magazine', 'Magazine: big cover story'], ['newspaper', 'Broadsheet: 3 newspaper columns'], ['blog', 'Blog: single reading column'], ['tiles', 'Bento tiles: picture mosaic'], ['portal', 'Compact portal: dense blocks']];
export const HEADER_LAYOUTS = [['classic', 'Centered logo'], ['left', 'Logo on the left'], ['nameplate', 'Newspaper nameplate']];
export const ART_LAYOUTS = [['sidebar', 'With sidebar'], ['wide', 'Wide reading column']];
export const HDR_STYLES = [["h01", "Centered Menu", "Logo and menu centered, soft links"], ["h02", "Pill Menu", "Rounded pill links on a light bar"], ["h03", "Folder Tabs", "Menu items as tabs"], ["h04", "Accent Top Bar", "Thick gradient strip above a clean header"], ["h05", "Dark Masthead", "Dark logo band, white text"], ["h06", "Slim Compact", "Small logo, thin menu bar"], ["h07", "Floating Card", "Header and menu as rounded floating cards"], ["h08", "Gradient Banner", "Full gradient logo band, dark menu"], ["h09", "Double Rule Press", "Uppercase spaced menu, double rules"], ["h10", "Floating Pill Bar", "Menu inside a rounded floating pill"], ["h11", "Block Highlight", "Active item as a solid colour block"], ["h12", "Glow Underline", "White menu with gradient glow underline"], ["h13", "Left Aligned", "Left logo with a divider and left menu"], ["h14", "Outlined Buttons", "Menu items as outlined buttons"], ["h15", "Grand Banner", "Tall banner header, menu spread evenly"]];
export const FTR_STYLES = [["f01", "Clean Light", "White footer with coloured headings"], ["f02", "Dark Solid + Line", "Charcoal footer with a gradient top line"], ["f03", "Centered Minimal", "Everything centered and stacked"], ["f04", "Two Column", "Wide about column and one links column"], ["f05", "Rounded Gradient", "Gradient footer with rounded top corners"], ["f06", "Floating Card", "Footer as a rounded card above the page edge"], ["f07", "Newspaper Rules", "Light paper, double rule, serif headings"], ["f08", "Accent Colour", "Solid brand-colour footer"], ["f09", "Glass Dark", "Translucent dark panels in the footer"], ["f10", "Compact Strip", "Small text, tight spacing"], ["f11", "Stacked Single", "One column, mobile style"], ["f12", "Soft Grey", "Light grey with brand headings"], ["f13", "Big About", "Large about block, three narrow columns"], ["f14", "Grid Cells", "Columns separated by lines"], ["f15", "Navy & Gold", "Deep navy with gold headings, rounded top"]];
export const STRUCT = {
  sNav: ['Menu bar', [['dark', 'Dark gradient'], ['solid', 'Solid colour'], ['light', 'Light bar'], ['line', 'Minimal underline']]],
  sCard: ['Cards', [['3d', 'Raised 3D'], ['flat', 'Flat with border'], ['glass', 'Frosted glass'], ['brutal', 'Bold outline']]],
  sHead: ['Section headings', [['gradbar', 'Gradient underline'], ['leftbar', 'Left bar'], ['rule', 'Newspaper rule'], ['plain', 'Plain']]],
  sTicker: ['Breaking ticker', [['gradient', 'Gradient'], ['solid', 'Solid colour'], ['dark', 'Dark']]],
  sFooter: ['Footer', [['gradient', 'Gradient'], ['solid', 'Solid colour'], ['light', 'Light']]],
  sMast: ['Header (logo area)', [['tint', 'Soft tint'], ['plain', 'Plain']]],
};
export const FONT_BODY = [
  { id: 'default', label: 'Noto Sans (default)', stack: "'Noto Sans Kannada', 'Inter', system-ui, sans-serif" },
  { id: 'serif', label: 'Noto Serif (newspaper)', stack: "'Noto Serif Kannada', 'Noto Serif', Georgia, serif", gf: 'Noto+Serif+Kannada:wght@400;500;700' },
  { id: 'baloo', label: 'Baloo Tamma 2 (rounded)', stack: "'Baloo Tamma 2', 'Noto Sans Kannada', sans-serif", gf: 'Baloo+Tamma+2:wght@400;500;600;700;800' },
  { id: 'anek', label: 'Anek Kannada (modern)', stack: "'Anek Kannada', 'Noto Sans Kannada', sans-serif", gf: 'Anek+Kannada:wght@400;500;600;700;800' },
  { id: 'tiro', label: 'Tiro Kannada (classic)', stack: "'Tiro Kannada', 'Noto Serif Kannada', serif", gf: 'Tiro+Kannada' },
];
export const FONT_HEAD = [
  { id: 'default', label: 'Noto Serif (default)', stack: "'Noto Serif Kannada', 'Noto Serif', Georgia, serif" },
  { id: 'sans', label: 'Noto Sans (clean)', stack: "'Noto Sans Kannada', 'Inter', system-ui, sans-serif" },
  { id: 'baloo', label: 'Baloo Tamma 2 (rounded)', stack: "'Baloo Tamma 2', 'Noto Sans Kannada', sans-serif", gf: 'Baloo+Tamma+2:wght@400;500;600;700;800' },
  { id: 'anek', label: 'Anek Kannada (modern)', stack: "'Anek Kannada', 'Noto Sans Kannada', sans-serif", gf: 'Anek+Kannada:wght@400;500;600;700;800' },
  { id: 'tiro', label: 'Tiro Kannada (classic)', stack: "'Tiro Kannada', 'Noto Serif Kannada', serif", gf: 'Tiro+Kannada' },
];
export const HEAD_WEIGHTS = [[0, 'Automatic'], [600, 'Semi-bold'], [700, 'Bold'], [800, 'Extra bold']];
export const SHADOWS = [['flat', 'Flat (outline only)'], ['soft', 'Soft (default)'], ['strong', 'Strong (deeper)']];
export const SPACINGS = [['compact', 'Compact'], ['normal', 'Normal'], ['roomy', 'Roomy']];
export const SIDEBARS = [['right', 'Right'], ['left', 'Left']];
export const RANGES = { scale: [85, 130], lineHeight: [130, 220], width: [1000, 1600], radius: [0, 30] };
const fontOf = (list, id) => list.find((f) => f.id === id) || list[0];
export const fontsHref = (t) => {
  const fam = [...new Set([fontOf(FONT_BODY, t.fontBody).gf, fontOf(FONT_HEAD, t.fontHead).gf].filter(Boolean))];
  return fam.length ? `https://fonts.googleapis.com/css2?${fam.map((f) => `family=${f}`).join('&')}&display=swap` : '';
};
// Loads the extra Google fonts a theme needs (the default fonts are already loaded by index.html).
export function ensureFonts(t) {
  if (typeof document === 'undefined') return;
  const href = fontsHref(t); let el = document.getElementById('theme-fonts');
  if (!href) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('link'); el.id = 'theme-fonts'; el.rel = 'stylesheet'; document.head.appendChild(el); }
  if (el.getAttribute('href') !== href) el.setAttribute('href', href);
}
export const removeFonts = () => { if (typeof document !== 'undefined') { const el = document.getElementById('theme-fonts'); if (el) el.remove(); } };
export const COLOR_KEYS = ['c1', 'c2', 'c3', 'gold1', 'gold2', 'bg', 'heading', 'nav1', 'nav2', 'nav3', 'foot1', 'foot2', 'foot3'];

const T = (name, desc, o) => ({ id: o.template, name, desc, t: { ...DEFAULT_THEME, ...o } });
// Ready-made designs. Choosing one replaces colours, fonts, layout and styles; everything can still be tuned afterwards.
export const TEMPLATES = [
  T('Vivid Gradient', 'The current colourful slider layout', { template: 'vivid' }),
  T('Classic Broadsheet', 'Three newspaper columns, ruled headings', { template: 'newspaper', c1: '#b91c1c', c2: '#dc2626', c3: '#7f1d1d', bg: '#f7f7f7', heading: '#111111', nav1: '#111827', nav2: '#111827', nav3: '#111827', foot1: '#111827', foot2: '#111827', foot3: '#111827',
    fontBody: 'serif', fontHead: 'default', headWeight: 800, lineHeight: 175, radius: 2, shadow: 'flat', spacing: 'compact', sNav: 'solid', sCard: 'flat', sHead: 'rule', sTicker: 'solid', sFooter: 'solid', sMast: 'plain' }),
  T('Minimal Blog', 'One calm reading column, blue accent', { template: 'minimal', c1: '#2563eb', c2: '#3b82f6', c3: '#6366f1', gold1: '#bfdbfe', gold2: '#60a5fa', bg: '#ffffff', heading: '#0f172a',
    fontHead: 'sans', headWeight: 700, lineHeight: 175, width: 1160, radius: 10, spacing: 'roomy', sNav: 'line', sCard: 'flat', sHead: 'plain', sTicker: 'solid', sFooter: 'light', sMast: 'plain' }),
  T('Compact Portal', 'Slider, strip and boxed category blocks', { template: 'compact', c1: '#c8102e', c2: '#dc2626', c3: '#991b1b', bg: '#f1f3f6', heading: '#111111', nav1: '#b91c1c', nav2: '#b91c1c', nav3: '#b91c1c', foot1: '#1f2937', foot2: '#1f2937', foot3: '#1f2937',
    fontHead: 'sans', headWeight: 700, lineHeight: 150, scale: 95, width: 1320, radius: 4, shadow: 'flat', spacing: 'compact', sNav: 'solid', sCard: 'flat', sHead: 'leftbar', sTicker: 'dark', sFooter: 'solid', sMast: 'plain' }),
  T('Bento Glass', 'Picture mosaic with frosted cards', { template: 'glass', c1: '#6366f1', c2: '#8b5cf6', c3: '#ec4899', bg: '#eef2ff', heading: '#1e1b4b', nav1: '#312e81', nav2: '#5b21b6', nav3: '#be185d', foot1: '#312e81', foot2: '#5b21b6', foot3: '#be185d',
    fontBody: 'anek', fontHead: 'anek', headWeight: 700, radius: 20, spacing: 'roomy', sNav: 'light', sCard: 'glass', sMast: 'plain' }),
  T('Retro Paper', 'Cream paper and brown ink, nameplate header', { template: 'retro', c1: '#9a3412', c2: '#b45309', c3: '#78350f', gold1: '#fde68a', gold2: '#d97706', bg: '#fbf3e4', heading: '#2b1b0e', nav1: '#3b2a1a', nav2: '#3b2a1a', nav3: '#3b2a1a', foot1: '#3b2a1a', foot2: '#3b2a1a', foot3: '#3b2a1a',
    fontBody: 'serif', fontHead: 'tiro', headWeight: 0, lineHeight: 185, radius: 4, shadow: 'flat', sNav: 'solid', sCard: 'flat', sHead: 'rule', sTicker: 'solid', sFooter: 'solid', sMast: 'plain' }),
  T('Mono Magazine', 'Black and white cover-story layout', { template: 'mono', c1: '#111827', c2: '#374151', c3: '#6b7280', gold1: '#e5e7eb', gold2: '#9ca3af', bg: '#f3f4f6', heading: '#000000', nav1: '#111111', nav2: '#111111', nav3: '#111111', foot1: '#111111', foot2: '#111111', foot3: '#111111',
    fontHead: 'sans', headWeight: 800, radius: 0, shadow: 'flat', sNav: 'solid', sCard: 'flat', sHead: 'rule', sTicker: 'dark', sFooter: 'solid', sMast: 'plain' }),
  T('Soft Pastel Blog', 'Rounded, friendly single column', { template: 'pastel', c1: '#ec4899', c2: '#a855f7', c3: '#3b82f6', gold1: '#fde68a', gold2: '#f59e0b', bg: '#fdf4ff', heading: '#3b0764', nav1: '#a855f7', nav2: '#ec4899', nav3: '#f97316', foot1: '#7c3aed', foot2: '#c026d3', foot3: '#ec4899',
    fontBody: 'baloo', fontHead: 'baloo', headWeight: 700, radius: 26, spacing: 'roomy', sNav: 'light' }),
  T('Bold Tiles', 'Red and black mosaic, hard shadows', { template: 'bold', c1: '#e11d48', c2: '#f43f5e', c3: '#be123c', gold1: '#facc15', gold2: '#eab308', bg: '#ffffff', heading: '#000000', nav1: '#000000', nav2: '#000000', nav3: '#000000', foot1: '#000000', foot2: '#000000', foot3: '#000000',
    fontHead: 'sans', headWeight: 800, radius: 0, shadow: 'flat', sNav: 'solid', sCard: 'brutal', sHead: 'leftbar', sTicker: 'solid', sFooter: 'solid', sMast: 'plain' }),
  T('Ocean Magazine', 'Big cover story in blue and teal', { template: 'ocean', c1: '#0369a1', c2: '#0ea5e9', c3: '#4338ca', gold1: '#fde68a', gold2: '#f59e0b', bg: '#f1f7fb', heading: '#0b1b2b', nav1: '#0c1e3d', nav2: '#0b3a6f', nav3: '#0369a1', foot1: '#0c1e3d', foot2: '#0b3a6f', foot3: '#075985', radius: 16 }),
  T('Nature Portal', 'Dense green news portal', { template: 'forest', c1: '#15803d', c2: '#22a06b', c3: '#0f766e', gold1: '#fcd34d', gold2: '#f59e0b', bg: '#f3f8f4', heading: '#0f1f16', nav1: '#0b2a1a', nav2: '#14532d', nav3: '#166534', foot1: '#0b2a1a', foot2: '#14532d', foot3: '#0f766e', fontHead: 'default', headWeight: 800, sHead: 'leftbar' }),
  T('Royal Broadsheet', 'Purple and gold newspaper columns', { template: 'royal', c1: '#6d28d9', c2: '#a855f7', c3: '#db2777', gold1: '#fcd34d', gold2: '#f59e0b', bg: '#f6f3fc', heading: '#1e1033', nav1: '#1e0b45', nav2: '#4c1d95', nav3: '#6d28d9', foot1: '#1e0b45', foot2: '#4c1d95', foot3: '#86198f', radius: 18, headWeight: 800 }),
  T('Sunrise Tiles', 'Warm orange picture mosaic', { template: 'sunrise', c1: '#ea580c', c2: '#f43f5e', c3: '#a21caf', gold1: '#fde047', gold2: '#f59e0b', bg: '#fff7f0', heading: '#2a1308', nav1: '#3b0a45', nav2: '#9f1239', nav3: '#ea580c', foot1: '#3b0a45', foot2: '#7f1d4f', foot3: '#c2410c', fontBody: 'baloo', fontHead: 'baloo', radius: 22, spacing: 'roomy' }),
  T('Midnight Tiles', 'Picture mosaic with a deep navy header and neon accents', { template: 'midnight', c1: '#22d3ee', c2: '#818cf8', c3: '#e879f9', gold1: '#67e8f9', gold2: '#22d3ee', bg: '#e8edf5', heading: '#0f172a', nav1: '#020617', nav2: '#0f172a', nav3: '#1e1b4b', foot1: '#020617', foot2: '#0f172a', foot3: '#1e1b4b',
    fontHead: 'anek', headWeight: 700, radius: 16, shadow: 'soft', sNav: 'dark', sCard: 'glass', sHead: 'leftbar', sTicker: 'dark', sFooter: 'gradient', sMast: 'plain' }),
  T('Crimson Daily', 'Red and white broadsheet, nameplate header', { template: 'crimson', c1: '#be123c', c2: '#e11d48', c3: '#9f1239', bg: '#fffbfb', heading: '#1f1f1f', nav1: '#9f1239', nav2: '#9f1239', nav3: '#9f1239', foot1: '#4c0519', foot2: '#4c0519', foot3: '#4c0519',
    fontBody: 'serif', fontHead: 'tiro', headWeight: 700, radius: 3, shadow: 'flat', sNav: 'solid', sCard: 'flat', sHead: 'rule', sTicker: 'solid', sFooter: 'solid', sMast: 'plain' }),
  T('Lavender Magazine', 'Soft purple cover-story layout', { template: 'lavender', c1: '#7c3aed', c2: '#a78bfa', c3: '#ec4899', bg: '#faf5ff', heading: '#3b0764', nav1: '#4c1d95', nav2: '#6d28d9', nav3: '#a21caf', foot1: '#4c1d95', foot2: '#6d28d9', foot3: '#a21caf',
    fontHead: 'baloo', headWeight: 700, radius: 20, spacing: 'roomy', sNav: 'dark', sCard: '3d', sHead: 'gradbar', sTicker: 'gradient', sFooter: 'gradient', sMast: 'tint' }),
  T('Teal Clean Blog', 'Fresh teal single column, airy', { template: 'teal', c1: '#0d9488', c2: '#14b8a6', c3: '#0891b2', gold1: '#99f6e4', gold2: '#2dd4bf', bg: '#f0fdfa', heading: '#134e4a', fontHead: 'sans', radius: 12, spacing: 'roomy', width: 1160,
    sNav: 'light', sCard: 'flat', sHead: 'leftbar', sTicker: 'solid', sFooter: 'light', sMast: 'plain' }),
  T('Amber Portal', 'Warm amber dense portal with boxed blocks', { template: 'amber', c1: '#d97706', c2: '#f59e0b', c3: '#b45309', bg: '#fffbeb', heading: '#292524', nav1: '#78350f', nav2: '#78350f', nav3: '#78350f', foot1: '#451a03', foot2: '#451a03', foot3: '#451a03',
    fontHead: 'sans', headWeight: 800, scale: 96, width: 1300, radius: 6, shadow: 'flat', spacing: 'compact', sNav: 'solid', sCard: 'flat', sHead: 'leftbar', sTicker: 'dark', sFooter: 'solid', sMast: 'plain' }),
  T('Slate Pro Newsroom', 'Neutral grey broadsheet for serious news', { template: 'slate', c1: '#475569', c2: '#64748b', c3: '#334155', bg: '#f8fafc', heading: '#0f172a', nav1: '#0f172a', nav2: '#1e293b', nav3: '#334155', foot1: '#0f172a', foot2: '#1e293b', foot3: '#334155',
    fontBody: 'serif', fontHead: 'sans', headWeight: 800, radius: 4, shadow: 'flat', sNav: 'solid', sCard: 'flat', sHead: 'rule', sTicker: 'dark', sFooter: 'solid', sMast: 'plain' }),
  T('Rose Tiles', 'Pink and coral picture mosaic', { template: 'rose', c1: '#e11d48', c2: '#fb7185', c3: '#f97316', gold1: '#fecdd3', gold2: '#fb7185', bg: '#fff1f2', heading: '#4c0519', nav1: '#881337', nav2: '#be123c', nav3: '#ea580c', foot1: '#881337', foot2: '#be123c', foot3: '#ea580c',
    fontHead: 'baloo', headWeight: 700, radius: 18, sNav: 'dark', sCard: '3d', sHead: 'gradbar', sTicker: 'gradient', sFooter: 'gradient', sMast: 'tint' }),
];
const TPL_LAYOUTS = { vivid: ['classic', 'classic', 'sidebar'], newspaper: ['newspaper', 'nameplate', 'sidebar'], minimal: ['blog', 'left', 'wide'], compact: ['portal', 'left', 'sidebar'], glass: ['tiles', 'left', 'wide'],
  retro: ['classic', 'nameplate', 'sidebar'], mono: ['magazine', 'left', 'wide'], pastel: ['blog', 'classic', 'wide'], bold: ['tiles', 'classic', 'sidebar'], ocean: ['magazine', 'classic', 'wide'],
  forest: ['portal', 'nameplate', 'sidebar'], royal: ['newspaper', 'classic', 'sidebar'], sunrise: ['tiles', 'nameplate', 'wide'],
  midnight: ['tiles', 'classic', 'sidebar'], crimson: ['newspaper', 'nameplate', 'wide'], lavender: ['magazine', 'left', 'sidebar'], teal: ['blog', 'nameplate', 'sidebar'], amber: ['portal', 'classic', 'wide'], slate: ['newspaper', 'left', 'sidebar'], rose: ['tiles', 'left', 'sidebar'] };
TEMPLATES.forEach((p) => { const [h, hd, a] = TPL_LAYOUTS[p.id]; p.t.homeLayout = h; p.t.headerLayout = hd; p.t.artLayout = a; });

const HEX = /^#[0-9a-fA-F]{6}$/;
// Reads the saved JSON (website setting "theme_config"); anything invalid falls back to the default value.
export function parseTheme(raw) {
  let o = null; try { o = raw ? JSON.parse(raw) : null; } catch { o = null; }
  const t = { ...DEFAULT_THEME };
  if (o && typeof o === 'object') {
    COLOR_KEYS.forEach((k) => { if (typeof o[k] === 'string' && HEX.test(o[k])) t[k] = o[k]; });
    Object.entries(RANGES).forEach(([k, [lo, hi]]) => { if (Number.isInteger(o[k]) && o[k] >= lo && o[k] <= hi) t[k] = o[k]; });
    if (FONT_BODY.some((f) => f.id === o.fontBody)) t.fontBody = o.fontBody;
    if (FONT_HEAD.some((f) => f.id === o.fontHead)) t.fontHead = o.fontHead;
    if (HEAD_WEIGHTS.some(([w]) => w === o.headWeight)) t.headWeight = o.headWeight;
    if (SHADOWS.some(([v]) => v === o.shadow)) t.shadow = o.shadow;
    if (SPACINGS.some(([v]) => v === o.spacing)) t.spacing = o.spacing;
    if (SIDEBARS.some(([v]) => v === o.sidebar)) t.sidebar = o.sidebar;
    Object.entries(STRUCT).forEach(([k, [, opts]]) => { if (opts.some(([v]) => v === o[k])) t[k] = o[k]; });
    if (HOME_LAYOUTS.some(([v]) => v === o.homeLayout)) t.homeLayout = o.homeLayout;
    if (HEADER_LAYOUTS.some(([v]) => v === o.headerLayout)) t.headerLayout = o.headerLayout;
    if (ART_LAYOUTS.some(([v]) => v === o.artLayout)) t.artLayout = o.artLayout;
    if (o.hdrStyle === '' || HDR_STYLES.some(([v]) => v === o.hdrStyle)) t.hdrStyle = o.hdrStyle || '';
    if (o.ftrStyle === '' || FTR_STYLES.some(([v]) => v === o.ftrStyle)) t.ftrStyle = o.ftrStyle || '';
    if (typeof o.template === 'string' && /^[a-z0-9-]{1,20}$/.test(o.template)) t.template = o.template;
  }
  return t;
}
// Classes added to <body> so public-templates.css can restyle menu, cards, headings and so on.
export const structClasses = (t) => Object.keys(STRUCT).filter((k) => t[k] !== DEFAULT_THEME[k]).map((k) => `tpl-${{ sNav: 'nav', sCard: 'card', sHead: 'head', sTicker: 'ticker', sFooter: 'footer', sMast: 'mast' }[k]}-${t[k]}`);
export const layoutClasses = (t) => [...(t.headerLayout !== 'classic' && !t.hdrStyle ? [`tpl-hdr-${t.headerLayout}`] : []), ...(t.artLayout !== 'sidebar' ? [`tpl-art-${t.artLayout}`] : []), ...(t.hdrStyle ? [`tpl-hs-${t.hdrStyle}`] : []), ...(t.ftrStyle ? [`tpl-fs-${t.ftrStyle}`] : [])];
export const isDefault = (t) => JSON.stringify(t) === JSON.stringify(DEFAULT_THEME);
const SHADOW_CSS = {
  flat: '--e1:0 0 0 1px rgba(var(--tint),.12);--e2:0 0 0 1px rgba(var(--tint),.22);--e3:0 6px 18px rgba(var(--tint),.2);',
  strong: '--e1:0 2px 4px rgba(var(--tint),.12),0 12px 24px -8px rgba(var(--tint),.3);--e2:0 4px 6px rgba(var(--tint),.14),0 18px 30px rgba(var(--tint),.24),0 34px 50px -14px rgba(var(--tint),.4);--e3:0 6px 10px rgba(var(--tint),.16),0 24px 40px rgba(var(--tint),.3);',
};
export const themeCss = (t) => {
  const D = DEFAULT_THEME; const r = t.radius;
  let v = `--g-1:${t.c1};--g-2:${t.c2};--g-3:${t.c3};--g-gold-1:${t.gold1};--g-gold-2:${t.gold2};--red:${t.c1};--ts-bg:${t.bg};--ts-heading:${t.heading};--ts-nav-1:${t.nav1};--ts-nav-2:${t.nav2};--ts-nav-3:${t.nav3};--ts-foot-1:${t.foot1};--ts-foot-2:${t.foot2};--ts-foot-3:${t.foot3};`;
  if (t.fontBody !== D.fontBody) v += `--font-body:${fontOf(FONT_BODY, t.fontBody).stack};`;
  if (t.fontHead !== D.fontHead) v += `--font-head:${fontOf(FONT_HEAD, t.fontHead).stack};`;
  if (t.width !== D.width) v += `--maxw:${t.width}px;`;
  if (r !== D.radius) v += `--radius:${Math.round(r * 0.45)}px;--r-sm:${Math.round(r * 0.7)}px;--r-md:${r}px;--r-lg:${Math.round(r * 1.3)}px;`;
  if (SHADOW_CSS[t.shadow]) v += SHADOW_CSS[t.shadow];
  let css = `html:root{${v}}`;
  if (t.lineHeight !== D.lineHeight) css += `html body.public{line-height:${(t.lineHeight / 100).toFixed(2)}}`;
  if (t.headWeight) css += `html body.public :is(h1,h2,h3,h4,.headline){font-weight:${t.headWeight}}`;
  if (t.spacing === 'compact') css += 'html body.public .grid{gap:12px}html body.public .layout{gap:20px}';
  if (t.spacing === 'roomy') css += 'html body.public .grid{gap:26px}html body.public .layout{gap:42px}';
  if (t.sidebar === 'left') css += '@media (min-width:993px){html body.public .layout{grid-template-columns:320px minmax(0,1fr)}html body.public .layout>:nth-child(1){order:2}html body.public .layout>:nth-child(2){order:1}}';
  return css;
};
export { HEX };
