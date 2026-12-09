import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api, { mediaUrl } from '../services/api';
import { useSettings } from '../hooks';

// "Listen to this article": reads the article aloud with the visitor's device voices (Web Speech API, no server needed).
// Picks an Indian voice for the page language (Kannada kn-IN, English en-IN). Visitors can pause, stop, change speed and voice.
const L = {
  kn: { listen: 'ಲೇಖನ ಕೇಳಿ', pause: 'ವಿರಾಮ', resume: 'ಮುಂದುವರಿಸಿ', stop: 'ನಿಲ್ಲಿಸಿ', speed: 'ವೇಗ', voice: 'ಧ್ವನಿ', none: 'ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಲಭ್ಯವಿಲ್ಲ. ಸಾಧನದ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಕನ್ನಡ ಭಾಷಣ ಧ್ವನಿಯನ್ನು ಸ್ಥಾಪಿಸಿ (ಉದಾ. Google ಅಥವಾ Microsoft Kannada).', loading: 'ಆಡಿಯೋ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ…', fail: 'ಆಡಿಯೋ ಸಿದ್ಧಪಡಿಸಲು ಆಗಲಿಲ್ಲ. ನಂತರ ಪ್ರಯತ್ನಿಸಿ.', unsupported: 'ಈ ಬ್ರೌಸರ್ ಧ್ವನಿ ಓದುವಿಕೆಯನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ.' },
  en: { listen: 'Listen to article', pause: 'Pause', resume: 'Resume', stop: 'Stop', speed: 'Speed', voice: 'Voice', none: 'No matching voice is installed on this device. Install an Indian English voice in your device speech settings.', loading: 'Preparing audio…', fail: 'Could not prepare the audio. Please try again later.', unsupported: 'Your browser does not support reading aloud.' },
};
const SPEEDS = [0.8, 1, 1.25, 1.5];
const supported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

function toText(title, subtitle, html) {
  let body = '';
  try {
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    doc.querySelectorAll('script,style,iframe,video,figure,figcaption,table').forEach((el) => el.remove());
    doc.querySelectorAll('p,br,li,h1,h2,h3,h4,blockquote,div').forEach((el) => el.append(doc.createTextNode(' \n')));
    body = doc.body.textContent || '';
  } catch { body = ''; }
  return [title, subtitle, body].filter(Boolean).join('. \n').replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}
// Short pieces keep browsers from cutting off long speech (Chrome stops after ~15 s on one utterance).
function chunks(text, max = 170) {
  const out = [];
  text.split('\n').forEach((para) => {
    const parts = para.match(/[^.!?।]+[.!?।]*\s*/g) || [para];
    let cur = '';
    parts.forEach((p) => {
      if ((cur + p).length > max && cur) { out.push(cur.trim()); cur = ''; }
      if (p.length > max) { for (let i = 0; i < p.length; i += max) out.push(p.slice(i, i + max).trim()); } else cur += p;
    });
    if (cur.trim()) out.push(cur.trim());
  });
  return out.filter(Boolean);
}
const rank = (v, lang) => { const l = v.lang.replace('_', '-').toLowerCase(); if (lang === 'kn') return l.startsWith('kn') ? (l === 'kn-in' ? 0 : 1) : 9; if (l === 'en-in') return 0; return l.startsWith('en') ? 5 : 9; };

export default function ArticleSpeaker({ slug, title, subtitle, html, lang = 'kn' }) {
  const { data: site } = useSettings(); const serverOk = !!site && site.tts_enabled === '1'; const aud = useRef(null); const [failed, setFailed] = useState(false);
  const tx = lang === 'en' ? L.en : L.kn; const code = lang === 'en' ? 'en-IN' : 'kn-IN';
  const [voices, setVoices] = useState([]); const [state, setState] = useState('idle'); // idle | playing | paused
  const [rate, setRate] = useState(1); const [voiceName, setVoiceName] = useState('');
  const run = useRef(0); const queue = useRef([]); const pos = useRef(0);
  const text = useMemo(() => toText(title, subtitle, html), [title, subtitle, html]);

  useEffect(() => {
    if (!supported) return undefined;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load(); window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);
  const usable = useMemo(() => voices.filter((v) => rank(v, lang) < 9).sort((a, b) => rank(a, lang) - rank(b, lang)), [voices, lang]);
  useEffect(() => {
    let saved = ''; try { saved = localStorage.getItem(`tts_voice_${lang}`) || ''; } catch { /* ignore */ }
    setVoiceName(usable.some((v) => v.name === saved) ? saved : (usable[0] ? usable[0].name : ''));
  }, [usable, lang]);

  const cancel = useCallback(() => { run.current += 1; if (supported) window.speechSynthesis.cancel(); if (aud.current) { aud.current.pause(); aud.current = null; } setState('idle'); }, []);
  useEffect(() => cancel, [cancel, html, lang]); // stop when the article or language changes / page closes
  useEffect(() => { const h = () => window.speechSynthesis.cancel(); window.addEventListener('pagehide', h); return () => window.removeEventListener('pagehide', h); }, []);

  const speakFrom = useCallback((i, r, vName) => {
    const id = ++run.current; window.speechSynthesis.cancel(); pos.current = i;
    const voice = usable.find((v) => v.name === vName) || usable[0];
    const next = () => {
      if (id !== run.current) return;
      if (pos.current >= queue.current.length) { setState('idle'); return; }
      const u = new SpeechSynthesisUtterance(queue.current[pos.current]);
      u.lang = voice ? voice.lang : code; if (voice) u.voice = voice; u.rate = r;
      u.onend = () => { if (id === run.current) { pos.current += 1; next(); } };
      u.onerror = (e) => { if (id === run.current && e.error !== 'interrupted' && e.error !== 'canceled') setState('idle'); };
      window.speechSynthesis.speak(u);
    };
    setState('playing'); next();
  }, [usable, code]);

  const serverMode = serverOk && (!supported || usable.length === 0);
  if (!supported && !serverMode) return <div className="tts noprint"><span className="tts-note">{tx.unsupported}</span></div>;
  const startServer = async () => {
    setFailed(false); setState('loading'); const id = ++run.current;
    try {
      const r = await api.get(`/news/${slug}/audio`, { params: { lang } }); if (id !== run.current) return;
      const a = new Audio(mediaUrl(r.data.data.url)); a.playbackRate = rate; aud.current = a;
      a.onended = () => { aud.current = null; setState('idle'); };
      a.onerror = () => { aud.current = null; setFailed(true); setState('idle'); };
      await a.play(); setState('playing');
    } catch { if (id === run.current) { setFailed(true); setState('idle'); } }
  };
  const start = () => { if (serverMode) { startServer(); return; } queue.current = chunks(text); speakFrom(0, rate, voiceName); };
  const toggle = () => {
    if (state === 'idle') start();
    else if (state === 'loading') return;
    else if (state === 'playing') { if (aud.current) aud.current.pause(); else window.speechSynthesis.pause(); setState('paused'); }
    else { if (aud.current) aud.current.play().catch(() => {}); else window.speechSynthesis.resume(); setState('playing'); }
  };
  const changeRate = (e) => { const r = Number(e.target.value); setRate(r); if (aud.current) { aud.current.playbackRate = r; return; } if (state !== 'idle') speakFrom(Math.max(0, pos.current), r, voiceName); };
  const changeVoice = (e) => { const v = e.target.value; setVoiceName(v); try { localStorage.setItem(`tts_voice_${lang}`, v); } catch { /* ignore */ } if (state !== 'idle') speakFrom(Math.max(0, pos.current), rate, v); };
  const noVoice = !serverMode && voices.length > 0 && usable.length === 0;

  return (
    <div className={`tts noprint ${state === 'playing' || state === 'paused' ? 'is-on' : ''}`} role="group" aria-label={tx.listen}>
      <button type="button" className="tts-main" onClick={toggle} disabled={noVoice || state === 'loading'} aria-pressed={state === 'playing'}>
        <span className="tts-ico" aria-hidden>{state === 'playing' ? '⏸' : '🔊'}</span>
        {state === 'idle' ? tx.listen : state === 'loading' ? tx.loading : state === 'playing' ? tx.pause : tx.resume}
      </button>
      {(state === 'playing' || state === 'paused') && <button type="button" className="tts-stop" onClick={cancel} aria-label={tx.stop} title={tx.stop}>⏹ {tx.stop}</button>}
      {!noVoice && <label className="tts-opt">{tx.speed}
        <select value={rate} onChange={changeRate}>{SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}</select></label>}
      {!serverMode && usable.length > 1 && <label className="tts-opt">{tx.voice}
        <select value={voiceName} onChange={changeVoice}>{usable.map((v) => <option key={v.name} value={v.name}>{v.name.replace(/^(Microsoft|Google)\s+/, '')} ({v.lang})</option>)}</select></label>}
      {noVoice && <span className="tts-note">{tx.none}</span>}
      {failed && <span className="tts-note">{tx.fail}</span>}
    </div>
  );
}
