import { useEffect, useState } from 'react';
import { Outlet, Navigate, useParams, useLocation } from 'react-router-dom';
import { Header, Ticker, Footer } from '../components/Chrome';
import ScrollTop from '../components/ScrollTop';
import Popup from '../components/Popup';
import MusicPlayer from '../components/MusicPlayer';
import ThemeApplier from '../components/ThemeApplier';
import AdSlot from '../components/AdSlot';
import GoogleAnalytics from '../components/GoogleAnalytics';
import { useFavicon, useLang, useSettings, useTilt } from '../hooks';
import { t } from '../utils/i18n';
import '../styles/public.css';
import '../styles/public-3d.css';
import '../styles/public-vivid.css';
import '../styles/public-templates.css';
import '../styles/public-layouts.css';
import '../styles/public-hf.css';

export default function PublicLayout() {
  const { lang } = useParams(); const l = useLang(); const loc = useLocation(); const { data: s } = useSettings();
  const [maint, setMaint] = useState(false);
  useTilt(); useFavicon();
  useEffect(() => { document.body.classList.add('public'); const m = () => setMaint(true); window.addEventListener('site-maintenance', m); return () => { document.body.classList.remove('public'); window.removeEventListener('site-maintenance', m); }; }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  if (lang !== 'kn' && lang !== 'en') return <Navigate to="/kn" replace />;
  if (maint || (s && s.maintenance_mode === '1')) return <div className="maint"><h1>{s ? s[`site_name_${l}`] : ''}</h1><p>{t(l, 'maintenance')}</p></div>;
  return (
    <>
      <Header />
      <Ticker />
      <div className="wrap"><AdSlot position="header" /></div>
      <main id="main" className="page"><div className="wrap"><Outlet /></div></main>
      <div className="wrap"><AdSlot position="footer" /><AdSlot position="mobile" /></div>
      <Footer />
      <ScrollTop />
      <Popup />
      <MusicPlayer />
      <ThemeApplier />
      <GoogleAnalytics id={s && s.google_analytics_id} />
    </>
  );
}
