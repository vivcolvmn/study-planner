import { toMinutes } from './clock.js';
import { weekdayOfISO } from './dates.js';

function merge(list) {
  const sorted = list.map((w) => ({ ...w })).sort((a, b) => a.start - b.start);
  const out = [];
  for (const w of sorted) {
    const last = out.at(-1);
    if (last && w.start <= last.end) last.end = Math.max(last.end, w.end);
    else out.push(w);
  }
  return out;
}

function subtract(windows, blocks) {
  let result = windows;
  for (const b of blocks) {
    result = result.flatMap((w) => {
      if (b.end <= w.start || b.start >= w.end) return [w];
      const pieces = [];
      if (b.start > w.start) pieces.push({ start: w.start, end: b.start });
      if (b.end < w.end) pieces.push({ start: b.end, end: w.end });
      return pieces;
    });
  }
  return result;
}

// Free study windows [{ start, end }] in minutes for one date, from the plan's availability rows:
// weekly windows + extra-time exceptions - blocked exceptions. This mirrors the server's calendar.
export function windowsOn(date, rows) {
  const weekday = weekdayOfISO(date);
  const study = [];
  const blocked = [];
  for (const row of rows) {
    const window = { start: toMinutes(row.startTime), end: toMinutes(row.endTime) };
    if (row.kind === 'weekly') {
      if (row.weekday === weekday) study.push(window);
    } else if (row.onDate === date) {
      (row.available ? study : blocked).push(window);
    }
  }
  return subtract(merge(study), merge(blocked));
}