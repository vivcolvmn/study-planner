export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const toHHMM = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export const snap = (minutes, step = 15) => Math.round(minutes / step) * step;
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));