import { useState } from 'react';
import SocialIcon from './SocialIcon';
import { t } from '../utils/i18n';

// Facebook (and X/WhatsApp previews) can only fetch pages that are reachable on the public internet.
const isLocal = (url) => { try { const h = new URL(url).hostname; return h === 'localhost' || h === '127.0.0.1' || h === '::1' || /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(h) || h.endsWith('.local'); } catch { return false; } };
const popup = (href) => { const w = 620; const h = 560; const l = Math.max(0, (window.screen.width - w) / 2); const tp = Math.max(0, (window.screen.height - h) / 2); const win = window.open(href, 'share', `width=${w},height=${h},left=${l},top=${tp},noopener,noreferrer`); if (!win) window.open(href, '_blank', 'noopener,noreferrer'); };

export default function Share({ url, title, lang }) {
  const [note, setNote] = useState('');
  const u = encodeURIComponent(url); const ti = encodeURIComponent(title);
  const say = (m) => { setNote(m); setTimeout(() => setNote(''), 5000); };
  const copyText = async () => { try { await navigator.clipboard.writeText(url); return true; } catch { window.prompt('Copy link', url); return false; } };
  const copy = async () => { if (await copyText()) say(lang === 'kn' ? 'ಲಿಂಕ್ ನಕಲಿಸಲಾಗಿದೆ' : 'Link copied'); };
  const facebook = (e) => {
    e.preventDefault();
    if (isLocal(url)) { say(lang === 'kn' ? 'Facebook ಸಾರ್ವಜನಿಕ ವೆಬ್‌ಸೈಟ್‌ಗಳನ್ನು ಮಾತ್ರ ಹಂಚಬಲ್ಲದು — ಸೈಟ್ ಲೈವ್ ಆದ ಮೇಲೆ ಇದು ಕೆಲಸ ಮಾಡುತ್ತದೆ.' : 'Facebook can only share public websites — this will work once the site is live on your domain (not on localhost).'); return; }
    popup(`https://www.facebook.com/sharer/sharer.php?u=${u}`);
  };
  // Instagram has no web "share link" address. On phones use the system share sheet (it lists Instagram); on desktop copy the link and open Instagram.
  const instagram = async (e) => {
    e.preventDefault();
    if (navigator.share) {
      try { await navigator.share({ title, text: title, url }); return; } catch (err) { if (err && err.name === 'AbortError') return; }
    }
    await copyText();
    say(lang === 'kn' ? 'ಲಿಂಕ್ ನಕಲಿಸಲಾಗಿದೆ — Instagram ನಲ್ಲಿ ಪೇಸ್ಟ್ ಮಾಡಿ (ಸ್ಟೋರಿ / ಬಯೋ / ಮೆಸೇಜ್).' : 'Link copied — paste it into your Instagram story, bio or message.');
    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
  };
  return (
    <div className="share tools" aria-label={t(lang, 'share')}>
      <a className="fb" href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} onClick={facebook} rel="noopener noreferrer"><SocialIcon name="facebook" size={14} />Facebook</a>
      <a className="wa" href={`https://api.whatsapp.com/send?text=${ti}%20${u}`} target="_blank" rel="noopener noreferrer"><SocialIcon name="whatsapp" size={14} />WhatsApp</a>
      <a className="ig" href="https://www.instagram.com/" onClick={instagram} rel="noopener noreferrer"><SocialIcon name="instagram" size={14} />Instagram</a>
      <a className="x" href={`https://twitter.com/intent/tweet?url=${u}&text=${ti}`} target="_blank" rel="noopener noreferrer"><SocialIcon name="x" size={14} />X</a>
      <button className="cp" onClick={copy}>🔗 Link</button>
      {note && <span className="share-note" role="status">{note}</span>}
    </div>
  );
}
