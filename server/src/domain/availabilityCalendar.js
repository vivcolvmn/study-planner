import { toMinutes, addDays, weekdayOf } from './dates.js';

export function mergeIntervals(list) {
  const sorted = list.map((w) => ({ ...w })).sort((a, b) => a.start - b.start);
  const out = [];
  for (const w of sorted) {
    const last = out.at(-1);
    if (last && w.start <= last.end) last.end = Math.max(last.end, w.end);
    else out.push(w);
  }
  return out;
}

export function subtractIntervals(windows, blocks) {
  let result = windows.map((w) => ({ ...w }));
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

// Free study time for any date, from the rows in the `availability` table:
//   weekly windows + date exceptions that add time - date exceptions that block time.
export class AvailabilityCalendar {
  #weekly = new Map(); // weekday -> windows
  #extra = new Map();  // 'YYYY-MM-DD' -> windows
  #blocked = new Map();

  constructor(rows = []) {
    for (const row of rows) {
      const window = { start: toMinutes(row.startTime), end: toMinutes(row.endTime) };
      if (row.kind === 'weekly') this.#push(this.#weekly, row.weekday, window);
      else this.#push(row.available ? this.#extra : this.#blocked, row.onDate, window);
    }
  }

  #push(map, key, window) {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(window);
  }

  windowsOn(date) {
    const study = mergeIntervals([...(this.#weekly.get(weekdayOf(date)) ?? []), ...(this.#extra.get(date) ?? [])]);
    return subtractIntervals(study, mergeIntervals(this.#blocked.get(date) ?? []));
  }

  capacityOn(date) {
    return this.windowsOn(date).reduce((sum, w) => sum + (w.end - w.start), 0);
  }

  capacityBetween(from, to) {
    let total = 0;
    for (let day = from; day <= to; day = addDays(day, 1)) total += this.capacityOn(day);
    return total;
  }
}