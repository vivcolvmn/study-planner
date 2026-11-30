import test from 'node:test';
import assert from 'node:assert/strict';
import { Resource, Reading, Video, Note, Exercise } from '../src/domain/resources.js';
import { Task } from '../src/domain/task.js';
import { StudySession } from '../src/domain/studySession.js';
import { AvailabilityCalendar } from '../src/domain/availabilityCalendar.js';
import { Scheduler } from '../src/domain/scheduler.js';
import { DomainError } from '../src/domain/errors.js';

const weekly = (weekday, startTime, endTime) => ({ kind: 'weekly', weekday, startTime, endTime, available: true });
const task = (id, minutes, deadline, priority = 2) =>
  new Task({ id, subjectId: 1, title: `Task ${id}`, estimatedMinutes: minutes, deadline, priority });
const summarize = (result) => result.sessions.map((s) => `${s.date} ${s.startTime} ${s.durationMinutes}`);

// Mondays 18:00-20:00 and Wednesdays 18:00-19:00
const calendar = new AvailabilityCalendar([weekly(1, '18:00', '20:00'), weekly(3, '18:00', '19:00')]);
const base = { planStart: '2026-11-30', planEnd: '2026-12-18', today: '2026-11-30', calendar };
const scheduler = new Scheduler();

test('resources estimate time polymorphically', () => {
  assert.throws(() => new Resource({ title: 'x' }), TypeError);
  assert.ok(Resource.fromRow({ type: 'video', title: 'V' }) instanceof Video);
  assert.equal(new Reading({ title: 'R', estimatedMinutes: 40 }).estimateMinutes(), 40);
  assert.equal(new Video({ title: 'V', estimatedMinutes: 20 }).estimateMinutes(), 25);
  assert.equal(new Exercise({ title: 'E', estimatedMinutes: 30 }).estimateMinutes(), 35);
  assert.equal(new Note({ title: 'N' }).estimateMinutes(), 10);
  assert.throws(() => Resource.fromRow({ type: 'podcast', title: 'P' }), DomainError);
});

test('a parent task cannot be completed while subtasks are open', () => {
  const parent = new Task({ id: 1, subjectId: 1, title: 'Read', estimatedMinutes: 60 });
  const sub = new Task({ id: 2, subjectId: 1, parentTaskId: 1, title: 'Cards', estimatedMinutes: 30, status: 'in_progress' });
  assert.throws(() => parent.transitionTo('complete', { subtasks: [sub] }), DomainError);
  sub.transitionTo('complete');
  parent.transitionTo('complete', { subtasks: [sub] });
  assert.equal(parent.status, 'complete');
  assert.throws(() => parent.transitionTo('done'), DomainError);

  const p2 = new Task({ id: 1, subjectId: 1, title: 'Read', estimatedMinutes: 60 });
  const s2 = new Task({ id: 2, subjectId: 1, parentTaskId: 1, title: 'Cards', estimatedMinutes: 30 });
  assert.deepEqual(Task.schedulable([p2, s2]).map((t) => t.id), [2]);
});

test('moving a session locks it, and completed sessions cannot move', () => {
  const s = new StudySession({ id: 1, date: '2026-11-30', startMinutes: 1080, durationMinutes: 60, source: 'scheduler' });
  assert.equal(s.isKept(), false);
  s.moveTo({ date: '2026-12-01', startMinutes: 600 });
  assert.equal(s.locked, true);
  assert.equal(s.date, '2026-12-01');
  assert.equal(s.isKept(), true);
  s.transitionTo('complete');
  assert.throws(() => s.moveTo({ startMinutes: 700 }), DomainError);
});

test('session slots are validated and overlaps detected', () => {
  assert.throws(() => new StudySession({ date: '2026-11-30', startMinutes: 1400, durationMinutes: 60 }), DomainError);
  const a = new StudySession({ date: '2026-11-30', startMinutes: 600, durationMinutes: 60 });
  const b = new StudySession({ date: '2026-11-30', startMinutes: 630, durationMinutes: 60 });
  const c = new StudySession({ date: '2026-11-30', startMinutes: 660, durationMinutes: 60 });
  assert.equal(a.overlaps(b), true);
  assert.equal(a.overlaps(c), false);
});

test('calendar combines weekly windows with date exceptions', () => {
  const cal = new AvailabilityCalendar([
    weekly(1, '18:00', '20:00'),
    { kind: 'exception', onDate: '2026-12-07', startTime: '00:00', endTime: '23:59', available: false },
    { kind: 'exception', onDate: '2026-12-08', startTime: '09:00', endTime: '10:00', available: true },
  ]);
  assert.deepEqual(cal.windowsOn('2026-11-30'), [{ start: 1080, end: 1200 }]);
  assert.deepEqual(cal.windowsOn('2026-12-07'), []);
  assert.deepEqual(cal.windowsOn('2026-12-08'), [{ start: 540, end: 600 }]);
  assert.equal(cal.capacityBetween('2026-11-30', '2026-12-08'), 180);
});

test('scheduler places earlier deadlines first and splits across days', () => {
  const result = scheduler.generate({ ...base, tasks: [task(2, 90, '2026-12-07', 1), task(1, 60, '2026-12-02')] });
  assert.deepEqual(summarize(result), ['2026-11-30 18:00 60', '2026-11-30 19:00 60', '2026-12-02 18:00 30']);
  assert.deepEqual(result.sessions[0].taskIds, [1]);
  assert.equal(result.conflicts.length, 0);
  assert.equal(result.summary.fullyScheduled, true);
  assert.ok(result.assumptions.length > 0);
});

test('scheduler reports a shortfall instead of missing the deadline', () => {
  const result = scheduler.generate({ ...base, tasks: [task(1, 300, '2026-12-02')] });
  assert.equal(result.summary.totalMinutesScheduled, 180);
  assert.equal(result.conflicts[0].type, 'shortfall');
  assert.equal(result.conflicts[0].shortfallMinutes, 120);
  assert.equal(result.summary.fullyScheduled, false);
});

test('scheduler keeps locked sessions and plans around them', () => {
  const kept = new StudySession({
    id: 10, date: '2026-11-30', startMinutes: 1080, durationMinutes: 60, source: 'manual', locked: true, taskIds: [1],
  });
  const result = scheduler.generate({
    ...base, tasks: [task(1, 60, '2026-12-02'), task(2, 60, '2026-12-07')], keptSessions: [kept],
  });
  assert.deepEqual(summarize(result), ['2026-11-30 19:00 60']);
  assert.deepEqual(result.sessions[0].taskIds, [2]);
});

test('scheduler flags overdue tasks but still schedules them', () => {
  const result = scheduler.generate({ ...base, tasks: [task(1, 30, '2026-11-20')] });
  assert.equal(result.conflicts[0].type, 'overdue');
  assert.deepEqual(summarize(result), ['2026-11-30 18:00 30']);
});

test('scheduler does not schedule time that has already passed today', () => {
  const result = scheduler.generate({ ...base, nowMinutes: 19 * 60, tasks: [task(1, 60, '2026-12-07')] });
  assert.deepEqual(summarize(result), ['2026-11-30 19:00 60']);
});