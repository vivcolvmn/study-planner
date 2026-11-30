import { toHHMM, toMinutes } from './clock.js';
import { formatDate } from './dates.js';
import { formatTime } from './time.js';

export const NEUTRAL_COLOR = '#6b7280';

// Lookup tables built from the plan's subjects and tasks.
export function buildLookups(subjects, tasks) {
  return {
    subjectById: new Map(subjects.map((s) => [s.id, s])),
    taskById: new Map(tasks.map((t) => [t.id, t])),
  };
}

export const sessionTasks = (session, { taskById }) =>
  session.taskIds.map((id) => taskById.get(id)).filter(Boolean);

export function sessionTitle(session, lookups) {
  const tasks = sessionTasks(session, lookups);
  if (!tasks.length) return 'Study session';
  return tasks.length === 1 ? tasks[0].title : `${tasks[0].title} +${tasks.length - 1} more`;
}

// A session takes the color of its first task's subject.
export function sessionColor(session, lookups) {
  const first = sessionTasks(session, lookups)[0];
  return lookups.subjectById.get(first?.subjectId)?.color ?? NEUTRAL_COLOR;
}

export const endTimeOf = (session) => toHHMM(toMinutes(session.startTime) + session.durationMinutes);

// Same rule as the server: unfinished and already over.
export function isMissed(session, today, nowMinutes) {
  if (session.status === 'complete') return false;
  return (
    session.date < today ||
    (session.date === today && toMinutes(session.startTime) + session.durationMinutes <= nowMinutes)
  );
}

// A full spoken description for screen readers.
export function describeSession(session, lookups) {
  const day = formatDate(session.date, { weekday: 'short', month: 'short', day: 'numeric' });
  const status = session.status.replace('_', ' ');
  const kept = session.locked ? ', kept when the schedule is rebuilt' : '';
  return `${sessionTitle(session, lookups)}, ${day}, ${formatTime(session.startTime)} to ${formatTime(endTimeOf(session))}, ${status}${kept}`;
}