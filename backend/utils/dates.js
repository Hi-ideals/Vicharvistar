// All DATETIME columns are stored in UTC (the pool sets session time_zone = +00:00).
function toDbDate(input) {
  if (input === null || input === undefined || input === '') return null;
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return undefined; // invalid
  return d.toISOString().slice(0, 19).replace('T', ' ');
}
const nowDb = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

function readingTime(html, wpm = 180) {
  const words = String(html || '').replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / wpm));
}
module.exports = { toDbDate, nowDb, readingTime };
