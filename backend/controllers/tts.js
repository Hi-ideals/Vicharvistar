// Server-made article audio (Azure Speech neural voices). Works on every device, including Kannada where the browser has no voice.
// Needs AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in backend/.env. Audio is made once per article version and cached in uploads/tts.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const storage = require('../services/storage');
const svc = require('../services/newsService');
const { ApiError, asyncHandler } = require('../utils/http');
const { plain } = require('../utils/sanitize');

const enabled = () => !!(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION);
const VOICES = () => ({ kn: process.env.AZURE_TTS_VOICE_KN || 'kn-IN-SapnaNeural', en: process.env.AZURE_TTS_VOICE_EN || 'en-IN-NeerjaNeural' });
const MAX_CHARS = 20000;
const inflight = new Map();

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function articleText(n) {
  const html = String(n.content || '').replace(/<(script|style|figure|table|iframe|video)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|div|li|h[1-6]|blockquote)>|<br\s*\/?>/gi, '\n');
  const body = decode(plain(html)).replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  return [n.title, n.subtitle, body].filter(Boolean).join('.\n').slice(0, MAX_CHARS);
}
function chunk(text, max = 2800) {
  const out = []; let cur = '';
  for (const part of text.match(/[^.!?।\n]+[.!?।\n]*\s*/g) || [text]) {
    if ((cur + part).length > max && cur) { out.push(cur); cur = ''; }
    if (part.length > max) { for (let i = 0; i < part.length; i += max) out.push(part.slice(i, i + max)); } else cur += part;
  }
  if (cur.trim()) out.push(cur);
  return out.map((c) => c.trim()).filter(Boolean);
}
async function synth(text, voice) {
  const ssml = `<speak version="1.0" xml:lang="${voice.slice(0, 5)}" xmlns="http://www.w3.org/2001/10/synthesis"><voice name="${voice}">${esc(text)}</voice></speak>`;
  const r = await fetch(`https://${process.env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: { 'Ocp-Apim-Subscription-Key': process.env.AZURE_SPEECH_KEY, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'User-Agent': 'uttara-suddi-news' },
    body: ssml,
  });
  if (!r.ok) throw new ApiError(502, `Voice service error (${r.status}). Check AZURE_SPEECH_KEY and AZURE_SPEECH_REGION.`);
  return Buffer.from(await r.arrayBuffer());
}
async function exists(key) {
  if (config.upload.driver === 's3') { try { return (await fetch(storage.publicUrl(key), { method: 'HEAD' })).ok; } catch { return false; } }
  return fs.promises.access(path.join(config.upload.dir, key)).then(() => true, () => false);
}

exports.enabled = enabled;
exports.audio = asyncHandler(async (req, res) => {
  if (!enabled()) throw new ApiError(404, 'Server audio is not configured');
  const n = await svc.publicBySlug(req.params.slug, req.query.lang);
  if (!n) throw new ApiError(404, 'News not found');
  const lang = (n.content_lang || req.query.lang) === 'en' ? 'en' : 'kn';
  const voice = VOICES()[lang]; const text = articleText(n);
  if (!text) throw new ApiError(422, 'Nothing to read');
  const hash = crypto.createHash('sha1').update(voice + '|' + text).digest('hex').slice(0, 10);
  const key = `tts/${n.id}-${lang}-${hash}.mp3`;
  if (!(await exists(key))) {
    if (!inflight.has(key)) {
      inflight.set(key, (async () => {
        const parts = []; for (const c of chunk(text)) parts.push(await synth(c, voice));
        await storage.save(key, Buffer.concat(parts), 'audio/mpeg');
        if (config.upload.driver !== 's3') { // drop older versions of this article's audio
          const dir = path.join(config.upload.dir, 'tts');
          for (const f of await fs.promises.readdir(dir).catch(() => [])) if (f.startsWith(`${n.id}-${lang}-`) && f !== path.basename(key)) await fs.promises.unlink(path.join(dir, f)).catch(() => {});
        }
      })().finally(() => inflight.delete(key)));
    }
    await inflight.get(key);
  }
  res.set('Cache-Control', 'no-store').json({ data: { url: storage.publicUrl(key), voice } });
});
