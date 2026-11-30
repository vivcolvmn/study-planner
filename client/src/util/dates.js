// Dates are 'YYYY-MM-DD' strings throughout. These helpers use the browser's local
// timezone, so "today" is the learner's today, not the server's.
const pad = (n) => String(n).padStart(2, '0');
const parts = (iso) => iso.split('-').map(Number);

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const localToday = () => toISO(new Date());
export const localNowMinutes = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};

export function addDaysISO(iso, days) {
  const [y, m, d] = parts(iso);
  return toISO(new Date(y, m - 1, d + days));
}

export function formatDate(iso, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  const [y, m, d] = parts(iso);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, options);
}

export const formatRange = (start, end) => `${formatDate(start)} – ${formatDate(end)}`;

export function weekdayOfISO(iso) {
  const [y, m, d] = parts(iso);
  return new Date(y, m - 1, d).getDay(); // 0 = Sunday
}

// The Monday of the week that contains `iso`.
export const mondayOf = (iso) => addDaysISO(iso, -((weekdayOfISO(iso) + 6) % 7));