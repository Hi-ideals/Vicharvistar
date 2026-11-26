import { t } from '../utils/i18n';

export default function Pagination({ meta, onChange, lang }) {
  if (!meta || meta.pages <= 1) return null;
  const { page, pages } = meta;
  const nums = []; for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) nums.push(i);
  const go = (p) => { onChange(p); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return (
    <nav className="pager" aria-label="Pagination">
      <button disabled={page <= 1} onClick={() => go(page - 1)}>‹ {t(lang, 'previous')}</button>
      {nums[0] > 1 && <><button onClick={() => go(1)}>1</button>{nums[0] > 2 && <span>…</span>}</>}
      {nums.map((n) => <button key={n} className={n === page ? 'on' : ''} aria-current={n === page ? 'page' : undefined} onClick={() => go(n)}>{n}</button>)}
      {nums[nums.length - 1] < pages && <>{nums[nums.length - 1] < pages - 1 && <span>…</span>}<button onClick={() => go(pages)}>{pages}</button></>}
      <button disabled={page >= pages} onClick={() => go(page + 1)}>{t(lang, 'next_page')} ›</button>
    </nav>
  );
}
