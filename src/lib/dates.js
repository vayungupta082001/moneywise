
// Dates are local 'YYYY-MM-DD' strings. toISOString() is avoided because it
// converts to UTC and shifts early-morning entries to the previous day in IST.
const pad = (n) => String(n).padStart(2, '0');

export function toKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(now = new Date()) {
  return toKey(now);
}

export function parseKey(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

export function daysBetween(aKey, bKey) {
  const a = parseKey(aKey);
  const b = parseKey(bKey);
  if (!a || !b) return NaN;
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / 86400000);
}

export function addDays(key, n) {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

// "This week" = today + the 6 days before it
export function lastNDaysRange(n, today = todayKey()) {
  return { from: addDays(today, -(n - 1)), to: today };
}

export function monthRange(today = todayKey()) {
  const d = parseKey(today);
  const from = toKey(new Date(d.getFullYear(), d.getMonth(), 1));
  const to = toKey(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  return { from, to };
}

export function inRange(key, { from, to }) {
  return (!from || key >= from) && (!to || key <= to);
}

const fmtLong = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtShort = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const fmtWeekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });

export function formatDate(key, { short = false } = {}) {
  const d = parseKey(key);
  if (!d) return key;
  return (short ? fmtShort : fmtLong).format(d);
}

export function weekday(key) {
  const d = parseKey(key);
  return d ? fmtWeekday.format(d) : '';
}

export function relativeDay(key, today = todayKey()) {
  const diff = daysBetween(key, today);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff > 1 && diff < 7) return `${weekday(key)}, ${formatDate(key, { short: true })}`;
  return formatDate(key);
}
