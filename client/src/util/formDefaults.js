// Starting values for each form. Pass the existing record to edit it, or null to add a new one.
export const subjectInitial = (s) => ({
  name: s?.name ?? '',
  description: s?.description ?? '',
  color: s?.color ?? '#2f5fd0',
});

export const outcomeInitial = (o) => ({
  description: o?.description ?? '',
  priority: String(o?.priority ?? 2),
  targetDate: o?.targetDate ?? '',
});

export const taskInitial = (t) => ({
  title: t?.title ?? '',
  notes: t?.notes ?? '',
  estimatedMinutes: String(t?.estimatedMinutes ?? 30),
  deadline: t?.deadline ?? '',
  status: t?.status ?? 'not_started',
  outcomeId: t?.outcomeId ? String(t.outcomeId) : '',
  resourceIds: t?.resourceIds ?? [],
});

export const resourceInitial = (r) => ({
  type: r?.type ?? 'reading',
  title: r?.title ?? '',
  url: r?.url ?? '',
  notes: r?.notes ?? '',
  estimatedMinutes: r?.estimatedMinutes ? String(r.estimatedMinutes) : '',
  outcomeId: r?.outcomeId ? String(r.outcomeId) : '',
});

export const weeklyInitial = (w) => ({
  weekday: String(w?.weekday ?? 1),
  startTime: w?.startTime ?? '18:00',
  endTime: w?.endTime ?? '20:00',
});

// A date exception that blocks 00:00-23:59 is shown as "blocked all day".
export const isAllDay = (e) => !e.available && e.startTime === '00:00' && e.endTime === '23:59';

export const exceptionInitial = (e) => ({
  onDate: e?.onDate ?? '',
  mode: e ? (e.available ? 'extra' : 'blocked') : 'blocked',
  allDay: e ? isAllDay(e) : true,
  startTime: e && !isAllDay(e) ? e.startTime : '09:00',
  endTime: e && !isAllDay(e) ? e.endTime : '10:00',
});