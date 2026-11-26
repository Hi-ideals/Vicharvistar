// Automatic backups: daily / weekly / monthly (+ manual and pre-restore).
// The database dump is written in pure Node (no mysqldump needed, so it also works on Windows),
// streamed through gzip, one statement per line. Optionally the uploads folder is zipped alongside.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const events = require('events');
const readline = require('readline');
const mysql = require('mysql2');
const pool = require('../config/db');
const config = require('../config');
const settingsSvc = require('./settings');

const BACKUP_DIR = path.resolve(__dirname, '..', process.env.BACKUP_DIR || 'backups');
const TZ = process.env.BACKUP_TZ || 'Asia/Kolkata';
const KINDS = ['daily', 'weekly', 'monthly', 'manual', 'pre-restore'];
const FILE_RE = /^(db|uploads)-\d{4}-\d{2}-\d{2}_\d{4}\.(sql\.gz|zip)$/;
const END_MARK = '-- END OF NEWS PORTAL BACKUP';
const BATCH_ROWS = 200;

const DEFAULTS = {
  backup_enabled: '1', backup_daily: '1', backup_weekly: '1', backup_monthly: '1', backup_time: '02:00',
  backup_keep_daily: '7', backup_keep_weekly: '4', backup_keep_monthly: '12', backup_include_uploads: '0',
};
const KEEP_OTHER = { manual: 20, 'pre-restore': 5 };

/* ---------- settings ---------- */
async function getSettings() {
  const [rows] = await pool.query("SELECT setting_key, setting_value FROM website_settings WHERE setting_key LIKE 'backup\\_%'");
  const s = { ...DEFAULTS };
  for (const r of rows) if (r.setting_key in DEFAULTS) s[r.setting_key] = r.setting_value;
  return s;
}
async function saveSettings(input) {
  const out = {};
  for (const k of Object.keys(DEFAULTS)) {
    if (input[k] === undefined) continue;
    let v = String(input[k]).trim();
    if (['backup_enabled', 'backup_daily', 'backup_weekly', 'backup_monthly', 'backup_include_uploads'].includes(k)) v = v === '1' || v === 'true' ? '1' : '0';
    else if (k === 'backup_time') { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw Object.assign(new Error('Time must be HH:MM (24-hour)'), { status: 422, details: { [k]: 'Use HH:MM, e.g. 02:00' } }); }
    else if (!/^\d{1,3}$/.test(v) || Number(v) < 1 || Number(v) > 365) throw Object.assign(new Error('Keep count must be between 1 and 365'), { status: 422, details: { [k]: 'Enter a number from 1 to 365' } });
    out[k] = v;
  }
  for (const [k, v] of Object.entries(out)) {
    await pool.query('INSERT INTO website_settings (setting_key, setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)', [k, v]);
  }
  settingsSvc.invalidate();
  return getSettings();
}

/* ---------- time helpers (IST by default) ---------- */
function zoned(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { y: p.year, m: p.month, d: p.day, hh: p.hour, mm: p.minute, weekday: p.weekday, date: `${p.year}-${p.month}-${p.day}`, stamp: `${p.year}-${p.month}-${p.day}_${p.hour}${p.minute}` };
}

/* ---------- filesystem ---------- */
const dirOf = (kind) => path.join(BACKUP_DIR, kind);
const ensureDir = (kind) => fs.promises.mkdir(dirOf(kind), { recursive: true });
function safePath(kind, name) {
  if (!KINDS.includes(kind) || !FILE_RE.test(name)) throw Object.assign(new Error('Invalid backup file'), { status: 400 });
  return path.join(dirOf(kind), name);
}
async function listAll() {
  const items = [];
  for (const kind of KINDS) {
    let names = [];
    try { names = await fs.promises.readdir(dirOf(kind)); } catch { continue; }
    for (const name of names) {
      if (!FILE_RE.test(name)) continue;
      const st = await fs.promises.stat(path.join(dirOf(kind), name));
      items.push({ kind, name, type: name.startsWith('db-') ? 'database' : 'uploads', size: st.size, created_at: st.mtime.toISOString(), stamp: name.replace(/^(db|uploads)-/, '').replace(/\.(sql\.gz|zip)$/, '') });
    }
  }
  return items.sort((a, b) => b.created_at.localeCompare(a.created_at) || a.name.localeCompare(b.name));
}

/* ---------- dump ---------- */
const esc = (v) => (v === null || v === undefined ? 'NULL' : mysql.escape(v));
const oneLine = (sql) => sql.replace(/\r?\n/g, ' ');

async function dumpDatabase(outPath) {
  const tmp = `${outPath}.tmp`;
  const gz = zlib.createGzip({ level: 6 });
  const file = fs.createWriteStream(tmp);
  const done = new Promise((resolve, reject) => { file.on('finish', resolve); file.on('error', reject); gz.on('error', reject); });
  gz.pipe(file);
  const write = (line) => (gz.write(`${line}\n`) ? Promise.resolve() : events.once(gz, 'drain')); // once() also rejects on stream error and cleans its listeners

  const conn = await pool.getConnection();
  try {
    await conn.query('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await conn.query('START TRANSACTION WITH CONSISTENT SNAPSHOT');
    await write(`-- News Portal database backup | database: ${config.db.database} | created ${new Date().toISOString()}`);
    await write('SET NAMES utf8mb4;'); await write("SET time_zone = '+00:00';"); await write('SET FOREIGN_KEY_CHECKS = 0;'); await write("SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';");
    const [tables] = await conn.query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
    for (const row of tables) {
      const table = Object.values(row)[0];
      const [[create]] = await conn.query(`SHOW CREATE TABLE \`${table}\``);
      await write(`DROP TABLE IF EXISTS \`${table}\`;`);
      await write(`${oneLine(create['Create Table'])};`);
      let batch = []; let cols = null;
      const flush = async () => { if (batch.length) { await write(`INSERT INTO \`${table}\` (${cols}) VALUES ${batch.join(',')};`); batch = []; } };
      await new Promise((resolve, reject) => {
        const stream = conn.connection.query(`SELECT * FROM \`${table}\``).stream({ highWaterMark: 500 });
        stream.on('data', (r) => {
          if (!cols) cols = Object.keys(r).map((c) => `\`${c}\``).join(',');
          batch.push(`(${Object.values(r).map(esc).join(',')})`);
          if (batch.length >= BATCH_ROWS) { stream.pause(); flush().then(() => stream.resume(), reject); }
        });
        stream.on('end', resolve); stream.on('error', reject);
      });
      await flush();
    }
    await write('SET FOREIGN_KEY_CHECKS = 1;'); await write(END_MARK);
    await conn.query('ROLLBACK');
  } catch (e) {
    gz.destroy(); file.destroy(); await fs.promises.rm(tmp, { force: true }); throw e;
  } finally { conn.release(); }
  gz.end(); await done;
  await fs.promises.rename(tmp, outPath);
  return fs.promises.stat(outPath);
}

async function zipUploads(outPath) {
  const dir = config.upload.dir;
  if (!fs.existsSync(dir)) return null;
  const archiver = require('archiver');
  const tmp = `${outPath}.tmp`;
  await new Promise((resolve, reject) => {
    const out = fs.createWriteStream(tmp); const zip = archiver('zip', { zlib: { level: 6 } });
    out.on('close', resolve); out.on('error', reject); zip.on('error', reject);
    zip.pipe(out); zip.glob('**/*', { cwd: dir, dot: false, ignore: ['**/.gitkeep'] }); zip.finalize();
  });
  await fs.promises.rename(tmp, outPath);
  return fs.promises.stat(outPath);
}

/* ---------- run / prune ---------- */
let running = false;
const state = { lastRun: null, lastError: null };
const isRunning = () => running;

async function run(kind = 'manual', { includeUploads } = {}) {
  if (!KINDS.includes(kind)) throw new Error('Unknown backup type');
  if (running) throw Object.assign(new Error('Another backup is already running'), { status: 409 });
  running = true;
  try {
    const s = await getSettings();
    const withUploads = includeUploads === undefined ? s.backup_include_uploads === '1' : !!includeUploads;
    await ensureDir(kind);
    const stamp = zoned().stamp;
    const files = [];
    const dbPath = path.join(dirOf(kind), `db-${stamp}.sql.gz`);
    files.push({ name: path.basename(dbPath), size: (await dumpDatabase(dbPath)).size });
    if (withUploads && kind !== 'pre-restore') {
      const upPath = path.join(dirOf(kind), `uploads-${stamp}.zip`);
      const st = await zipUploads(upPath); if (st) files.push({ name: path.basename(upPath), size: st.size });
    }
    await prune(kind, s);
    state.lastRun = { kind, at: new Date().toISOString(), files }; state.lastError = null;
    console.log(`[backup] ${kind}: ${files.map((f) => `${f.name} (${(f.size / 1024).toFixed(0)} KB)`).join(', ')}`);
    return { kind, stamp, files };
  } catch (e) {
    state.lastError = { kind, at: new Date().toISOString(), message: e.message };
    console.error(`[backup] ${kind} failed:`, e.message);
    throw e;
  } finally { running = false; }
}

async function prune(kind, s) {
  const keep = KEEP_OTHER[kind] || Number(s[`backup_keep_${kind}`]) || 7;
  const all = (await listAll()).filter((i) => i.kind === kind);
  const stamps = [...new Set(all.map((i) => i.stamp))].sort().reverse();
  for (const old of stamps.slice(keep)) {
    for (const i of all.filter((x) => x.stamp === old)) await fs.promises.rm(path.join(dirOf(kind), i.name), { force: true });
  }
}

async function remove(kind, name) { await fs.promises.rm(safePath(kind, name), { force: true }); }

/* ---------- restore ---------- */
async function verifyDump(filePath) {
  let lines = 0; let ended = false;
  const rl = readline.createInterface({ input: fs.createReadStream(filePath).pipe(zlib.createGunzip()), crlfDelay: Infinity });
  for await (const line of rl) { lines++; if (line === END_MARK) ended = true; }
  if (!ended || lines < 5) throw Object.assign(new Error('This backup file is incomplete or damaged. Nothing was changed.'), { status: 422 });
  return lines;
}

async function restoreFromFile(filePath, { safetyBackup = true } = {}) {
  if (running) throw Object.assign(new Error('A backup is running; try again in a moment'), { status: 409 });
  await verifyDump(filePath);
  if (safetyBackup) await run('pre-restore', { includeUploads: false });
  running = true;
  const conn = await pool.getConnection();
  let count = 0;
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    const rl = readline.createInterface({ input: fs.createReadStream(filePath).pipe(zlib.createGunzip()), crlfDelay: Infinity });
    for await (const line of rl) {
      if (!line || line.startsWith('--')) continue;
      await conn.query(line); count++;
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally { conn.release(); running = false; settingsSvc.invalidate(); }
  return { statements: count };
}
const restore = (kind, name, opts) => restoreFromFile(safePath(kind, name), opts);

/* ---------- scheduler tick (called every minute) ---------- */
async function tick() {
  if (running) return;
  const s = await getSettings();
  if (s.backup_enabled !== '1') return;
  const now = zoned(); const [th, tm] = s.backup_time.split(':').map(Number);
  if (Number(now.hh) * 60 + Number(now.mm) < th * 60 + tm) return; // wait for the configured time; if the server was off, run as soon as it is back
  const all = await listAll(); const stampsOf = (k) => all.filter((i) => i.kind === k && i.type === 'database').map((i) => i.stamp.slice(0, 10));
  const daysAgo = (dateStr) => Math.floor((Date.parse(now.date) - Date.parse(dateStr)) / 86400000);
  const due = [];
  if (s.backup_daily === '1' && !stampsOf('daily').includes(now.date)) due.push('daily');
  if (s.backup_weekly === '1' && !stampsOf('weekly').some((d) => daysAgo(d) < 7)) due.push('weekly');
  if (s.backup_monthly === '1' && !stampsOf('monthly').some((d) => d.slice(0, 7) === now.date.slice(0, 7))) due.push('monthly');
  for (const kind of due) { try { await run(kind); } catch { /* recorded in state.lastError */ } }
}

function nextRun(s) {
  if (s.backup_enabled !== '1' || !(s.backup_daily === '1' || s.backup_weekly === '1' || s.backup_monthly === '1')) return null;
  return s.backup_time;
}

module.exports = { BACKUP_DIR, KINDS, DEFAULTS, getSettings, saveSettings, listAll, run, remove, restore, restoreFromFile, safePath, tick, state, isRunning, nextRun, zoned, verifyDump, TZ };
