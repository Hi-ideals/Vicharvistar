import { Link } from 'react-router-dom';
import { useLang } from '../hooks';
import { t } from '../utils/i18n';

export default function NotFound() {
  const lang = useLang();
  return <div className="empty"><h1 className="headline" style={{ fontSize: '4rem', margin: 0, color: 'var(--red)' }}>404</h1><p>{t(lang, 'page_not_found')}</p><Link className="btn-red" to={`/${lang}`}>{t(lang, 'back_home')}</Link></div>;
}
