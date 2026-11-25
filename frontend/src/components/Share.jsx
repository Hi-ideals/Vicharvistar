import { useState } from 'react';
import { t } from '../utils/i18n';

export default function Share({ url, title, lang }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url); const ti = encodeURIComponent(title);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { window.prompt('Copy link', url); } };
  return (
    <div className="share tools" aria-label={t(lang, 'share')}>
      <a className="fb" href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener noreferrer">Facebook</a>
      <a className="wa" href={`https://api.whatsapp.com/send?text=${ti}%20${u}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a className="x" href={`https://twitter.com/intent/tweet?url=${u}&text=${ti}`} target="_blank" rel="noopener noreferrer">X</a>
      <button className="cp" onClick={copy}>{copied ? '✓' : '🔗'} Link</button>
    </div>
  );
}
