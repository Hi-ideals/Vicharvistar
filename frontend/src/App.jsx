import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import Home from './pages/Home';
import Listing from './pages/Listing';
import Article from './pages/Article';
import { Videos, VideoDetail, Galleries, GalleryDetail, StaticPage } from './pages/Media';
import NotFound from './pages/NotFound';

// Old /kn/news/<slug> links (already shared) → new /kn/blog/<slug>
function OldNewsLink() { const { slug } = useParams(); const loc = useLocation(); return <Navigate to={loc.pathname.replace(/\/news\/[^/]+\/?$/, `/blog/${encodeURIComponent(slug)}`) + loc.search + loc.hash} replace />; }

const AdminLayout = lazy(() => import('./admin/AdminLayout'));
const Login = lazy(() => import('./admin/Login'));
const Dashboard = lazy(() => import('./admin/Dashboard'));
const NewsList = lazy(() => import('./admin/NewsList'));
const NewsEditor = lazy(() => import('./admin/NewsEditor'));
const MediaLibrary = lazy(() => import('./admin/MediaLibrary'));
const GalleriesAdmin = lazy(() => import('./admin/Galleries'));
const PagesAdmin = lazy(() => import('./admin/Pages'));
const Crud = lazy(() => import('./admin/CrudRoutes'));
const Misc = lazy(() => import('./admin/MiscRoutes'));

const Fallback = () => <div style={{ padding: 40, textAlign: 'center' }}>Loading…</div>;
const defaultLang = () => { try { return localStorage.getItem('lang') === 'en' ? 'en' : 'kn'; } catch { return 'kn'; } };

export default function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        <Route path="/" element={<Navigate to={`/${defaultLang()}`} replace />} />
        <Route path="/admin/login" element={<Login />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="news" element={<NewsList />} />
          <Route path="news/:id" element={<NewsEditor />} />
          <Route path="media" element={<MediaLibrary />} />
          <Route path="galleries" element={<GalleriesAdmin />} />
          <Route path="pages" element={<PagesAdmin />} />
          <Route path="categories" element={<Crud name="categories" />} />
          <Route path="districts" element={<Crud name="districts" />} />
          <Route path="navigation" element={<Crud name="navigation" />} />
          <Route path="breaking" element={<Crud name="breaking" />} />
          <Route path="videos" element={<Crud name="videos" />} />
          <Route path="ads" element={<Crud name="ads" />} />
          <Route path="popups" element={<Crud name="popups" />} />
          <Route path="users" element={<Crud name="users" />} />
          <Route path="reporters" element={<Crud name="reporters" />} />
          <Route path="ads/report" element={<Misc name="adreports" />} />
          <Route path="comments" element={<Misc name="comments" />} />
          <Route path="subscribers" element={<Misc name="subscribers" />} />
          <Route path="audit" element={<Misc name="audit" />} />
          <Route path="profile" element={<Misc name="profile" />} />
          <Route path="settings" element={<Misc name="settings" />} />
          <Route path="theme" element={<Misc name="theme" />} />
          <Route path="backups" element={<Misc name="backups" />} />
          <Route path="seo" element={<Misc name="seo" />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="/:lang" element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="latest" element={<Listing kind="latest" />} />
          <Route path="search" element={<Listing kind="search" />} />
          <Route path="category/:slug" element={<Listing kind="category" />} />
          <Route path="district/:slug" element={<Listing kind="district" />} />
          <Route path="blog/:slug" element={<Article />} />
          <Route path="news/:slug" element={<OldNewsLink />} />
          <Route path="videos" element={<Videos />} />
          <Route path="video/:slug" element={<VideoDetail />} />
          <Route path="galleries" element={<Galleries />} />
          <Route path="gallery/:slug" element={<GalleryDetail />} />
          <Route path="page/:slug" element={<StaticPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
