import { useEffect, useRef, useState } from 'react';
import { mediaUrl } from '../services/api';
import { useLang, useSettings } from '../hooks';

// Background music for the public site. Admin controls on/off, the MP3 and the volume (Website settings).
// Visitors only get a mute button. Browsers block sound before the first click/tap, so playback starts on the first interaction.
const KEY = 'bgm_muted';
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

export default function MusicPlayer() {
  const { data: s } = useSettings(); const lang = useLang();
  const ref = useRef(null); const [muted, setMuted] = useState(read);
  const on = !!s && s.bg_music_enabled === '1' && !!s.bg_music_url;
  const vol = Math.min(1, Math.max(0, (s && s.bg_music_volume !== '' && s.bg_music_volume != null ? Number(s.bg_music_volume) : 40) / 100));

  useEffect(() => { if (ref.current) { ref.current.volume = vol; ref.current.muted = muted; } }, [vol, muted, on]);

  useEffect(() => {
    if (!on) return undefined;
    const a = ref.current; if (!a) return undefined;
    // Chrome/Safari only count click, pointerup, touchend and keydown as a user gesture (pointerdown/touchstart do not unlock audio)
    const events = ['click', 'pointerup', 'touchend', 'keydown'];
    const stop = () => events.forEach((e) => window.removeEventListener(e, start));
    function start() { a.play().then(stop).catch(() => {}); }
    a.play().catch(() => events.forEach((e) => window.addEventListener(e, start, { passive: true })));
    return () => { stop(); a.pause(); };
  }, [on, s && s.bg_music_url]);

  if (!on) return null;
  const toggle = () => { const v = !muted; setMuted(v); try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* ignore */ } if (!v && ref.current) ref.current.play().catch(() => {}); };
  const label = muted ? (lang === 'en' ? 'Unmute music' : 'ಸಂಗೀತ ಆನ್ ಮಾಡಿ') : (lang === 'en' ? 'Mute music' : 'ಸಂಗೀತ ಮ್ಯೂಟ್ ಮಾಡಿ');
  return (
    <>
      <audio ref={ref} src={mediaUrl(s.bg_music_url)} loop preload="auto" />
      <button type="button" className={`bgm-btn ${muted ? 'is-muted' : ''}`} onClick={toggle} aria-label={label} aria-pressed={muted} title={label}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9z" />
          {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
        </svg>
      </button>
    </>
  );
}
