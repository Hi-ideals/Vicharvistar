import { useEffect } from 'react';
import { useSettings } from '../hooks';
import { DEFAULT_THEME, ensureFonts, parseTheme, layoutClasses, removeFonts, structClasses, themeCss } from '../utils/theme';

// Applies the colours and text size chosen in Admin > Theme settings to the public site.
// Nothing is applied when no theme was saved, so the built-in design stays as it is.
export default function ThemeApplier() {
  const { data: s } = useSettings();
  const raw = s && s.theme_config;
  useEffect(() => {
    const root = document.documentElement; const body = document.body; let el = document.getElementById('theme-vars');
    const clearClasses = () => Array.from(body.classList).filter((c) => c.startsWith('tpl-')).forEach((c) => body.classList.remove(c));
    clearClasses();
    if (!raw) { if (el) el.remove(); removeFonts(); root.style.fontSize = ''; return undefined; }
    const t = parseTheme(raw);
    if (!el) { el = document.createElement('style'); el.id = 'theme-vars'; document.head.appendChild(el); }
    el.textContent = themeCss(t); ensureFonts(t); [...structClasses(t), ...layoutClasses(t)].forEach((c) => body.classList.add(c));
    root.style.fontSize = t.scale === DEFAULT_THEME.scale ? '' : `${t.scale}%`;
    return () => { if (el) el.remove(); removeFonts(); root.style.fontSize = ''; clearClasses(); }; // leaving the public site (e.g. to /admin) restores defaults
  }, [raw]);
  return null;
}
