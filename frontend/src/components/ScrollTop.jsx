import { useEffect, useState } from 'react';

/** Floating "back to top" button; appears after scrolling down, with a progress ring. */
export default function ScrollTop() {
  const [show, setShow] = useState(false);
  const [pct, setPct] = useState(0);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = window.scrollY; const max = document.documentElement.scrollHeight - window.innerHeight;
        setShow(y > 400); setPct(max > 0 ? Math.min(1, y / max) : 0);
      });
    };
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  const up = () => {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };
  const C = 2 * Math.PI * 21;
  return (
    <button type="button" className={`to-top ${show ? 'show' : ''}`} onClick={up} aria-label="Back to top" title="Back to top" tabIndex={show ? 0 : -1}>
      <svg viewBox="0 0 48 48" className="ring" aria-hidden="true"><circle cx="24" cy="24" r="21" className="trk" /><circle cx="24" cy="24" r="21" className="bar" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} /></svg>
      <svg viewBox="0 0 24 24" className="arr" aria-hidden="true"><path d="M12 19V6M5.5 12.5 12 6l6.5 6.5" /></svg>
    </button>
  );
}
