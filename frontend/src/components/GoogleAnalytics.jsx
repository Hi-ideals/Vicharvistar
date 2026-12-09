import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Loads gtag.js once when a GA4 measurement id is configured in Website Settings, and reports SPA page views.
export default function GoogleAnalytics({ id }) {
  const loc = useLocation();
  useEffect(() => {
    if (!id || !/^G-[A-Z0-9]+$/i.test(id) || window.__gaLoaded === id) return;
    window.__gaLoaded = id; window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); }; // eslint-disable-line prefer-rest-params
    window.gtag('js', new Date()); window.gtag('config', id, { send_page_view: false });
    const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`; document.head.appendChild(s);
  }, [id]);
  useEffect(() => { if (id && window.gtag) window.gtag('event', 'page_view', { page_path: loc.pathname + loc.search }); }, [id, loc.pathname, loc.search]);
  return null;
}
