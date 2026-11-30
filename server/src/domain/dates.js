// All dates are 'YYYY-MM-DD' strings and all math is done in UTC, so server
// timezone and daylight saving can never shift a day.
const DAY_MS = 86_400_000;
const parse = (iso) => Date.parse(`${iso}T00:00:00Z`);

export const addDays = (iso, n) => new Date(parse(iso) + n * DAY_MS).toISOString().slice(0, 10);
export const weekdayOf = (iso) => new Date(parse(iso)).getUTCDay(); // 0 = Sunday
export const maxDate = (a, b) => (a > b ? a : b);
export const minDate = (a, b) => (a < b ? a : b);

export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.slice(0, 5).split(':').map(Number);
  return h * 60 + m;
};

export const toHHMM = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export const daysBetween = (from, to) => Math.round((parse(to) - parse(from)) / DAY_MS);

// First day of the week containing `iso`. startDay: 0 = Sunday, 1 = Monday.
export const weekStartOf = (iso, startDay = 1) =>
  addDays(iso, -((weekdayOf(iso) - startDay + 7) % 7));