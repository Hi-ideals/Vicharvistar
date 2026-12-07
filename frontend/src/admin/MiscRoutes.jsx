import Backups from './Backups';
import ThemeSettings from './ThemeSettings';
import { AdReports, AuditLogs, Comments, Profile, SeoSettings, SiteSettings, Subscribers } from './Misc';

const map = { adreports: AdReports, comments: Comments, subscribers: Subscribers, audit: AuditLogs, profile: Profile, settings: SiteSettings, seo: SeoSettings, backups: Backups, theme: ThemeSettings };
export default function MiscRoutes({ name }) { const C = map[name]; return <C />; }
