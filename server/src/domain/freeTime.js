import { addDays, toHHMM } from './dates.js';
import { subtractIntervals } from './availabilityCalendar.js';

// Free study windows per day: availability, minus kept sessions, minus time already past today.
// Returns Map<'YYYY-MM-DD', [{ start, end }]> in minutes, only for days that have free time.
export function freeWindowsByDay({ calendar, keptSessions, from, to, today, nowMinutes = 0 }) {
  const occupied = new Map();
  for (const s of keptSessions) {
    if (!occupied.has(s.date)) occupied.set(s.date, []);
    occupied.get(s.date).push({ start: s.startMinutes, end: s.endMinutes });
  }
  const days = new Map();
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const taken = [...(occupied.get(day) ?? [])];
    if (day === today && nowMinutes > 0) taken.push({ start: 0, end: nowMinutes });
    const free = subtractIntervals(calendar.windowsOn(day), taken);
    if (free.length) days.set(day, free);
  }
  return days;
}

// Same data as [{ date, windows: [{ start: 'HH:MM', end: 'HH:MM' }] }], for prompts and API responses.
export function describeFreeWindows(freeByDay) {
  return [...freeByDay].map(([date, windows]) => ({
    date,
    windows: windows.map((w) => ({ start: toHHMM(w.start), end: toHHMM(w.end) })),
  }));
}