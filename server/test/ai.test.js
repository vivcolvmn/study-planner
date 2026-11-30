import test from 'node:test';
import assert from 'node:assert/strict';
import { Task } from '../src/domain/task.js';
import { AvailabilityCalendar } from '../src/domain/availabilityCalendar.js';
import { StudySession } from '../src/domain/studySession.js';
import { freeWindowsByDay, describeFreeWindows } from '../src/domain/freeTime.js';
import { ProposalValidator } from '../src/domain/proposalValidator.js';
import { ProposalBuilder } from '../src/domain/proposalBuilder.js';
import { parseJsonReply } from '../src/ai/jsonOutput.js';
import { FakeProvider } from '../src/ai/FakeProvider.js';
import { aiPlanEnvelopeSchema, aiSessionSchema } from '../src/validation/aiSchemas.js';

const weekly = (weekday, startTime, endTime) => ({ kind: 'weekly', weekday, startTime, endTime, available: true });
// Mondays 18:00-20:00 and Wednesdays 18:00-19:00. 2026-11-30 is a Monday.
const calendar = new AvailabilityCalendar([weekly(1, '18:00', '20:00'), weekly(3, '18:00', '19:00')]);
const task = (id, minutes, deadline, priority = 2) =>
  new Task({ id, subjectId: 1, title: `Task ${id}`, estimatedMinutes: minutes, deadline, priority });

const tasks = [task(1, 60, '2026-12-02', 1), task(2, 90, '2026-12-07')];
const range = { from: '2026-11-30', to: '2026-12-09' };
const plan = { startDate: '2026-11-30', endDate: '2026-12-18' };
const freeByDay = freeWindowsByDay({ calendar, keptSessions: [], today: '2026-11-30', ...range });

const proposal = (index, date, startTime, durationMinutes, taskIds, extra = {}) => ({
  index, date, startTime, durationMinutes, taskIds, resourceIds: [], focus: 'Study', rationale: '', ...extra,
});
const validator = () => new ProposalValidator({
  freeByDay, ...range, tasksById: new Map(tasks.map((t) => [t.id, t])), resourceIds: new Set([5]),
});

const mockContext = {
  tasks: [
    { id: 1, title: 'Task 1', remainingMinutes: 60, deadline: '2026-12-02', priority: 1, resourceIds: [] },
    { id: 2, title: 'Task 2', remainingMinutes: 90, deadline: '2026-12-07', priority: 2, resourceIds: [5] },
  ],
  freeWindows: describeFreeWindows(freeByDay),
};
const itemsFrom = (text) =>
  aiPlanEnvelopeSchema.parse(parseJsonReply(text)).sessions
    .map((raw, index) => ({ index, ...aiSessionSchema.parse(raw) }));

test('free windows subtract kept sessions and time already past', () => {
  const kept = [new StudySession({ date: '2026-11-30', startMinutes: 1080, durationMinutes: 60, source: 'manual', locked: true })];
  const free = freeWindowsByDay({ calendar, keptSessions: kept, today: '2026-11-30', nowMinutes: 19 * 60 + 30, ...range });
  assert.deepEqual(free.get('2026-11-30'), [{ start: 1170, end: 1200 }]);
  assert.deepEqual(describeFreeWindows(freeByDay).slice(0, 2), [
    { date: '2026-11-30', windows: [{ start: '18:00', end: '20:00' }] },
    { date: '2026-12-02', windows: [{ start: '18:00', end: '19:00' }] },
  ]);
  assert.equal(freeByDay.has('2026-12-01'), false);
});

test('validator accepts sessions that fit and rejects overlaps', () => {
  const { accepted, rejected } = validator().validate([
    proposal(0, '2026-11-30', '18:00', 60, [1]),
    proposal(1, '2026-11-30', '18:30', 60, [1]), // overlaps the first
    proposal(2, '2026-11-30', '19:00', 60, [2]),
  ]);
  assert.deepEqual(accepted.map((s) => s.index), [0, 2]);
  assert.deepEqual(rejected.map((r) => r.index), [1]);
  assert.match(rejected[0].reason, /does not fit/);
});

test('validator rejects sessions outside free time, plan dates, or without a known task', () => {
  const { accepted, rejected } = validator().validate([
    proposal(0, '2026-12-01', '18:00', 60, [1]), // Tuesday: no availability
    proposal(1, '2026-12-30', '18:00', 60, [1]), // beyond the plan range
    proposal(2, '2026-11-30', '18:00', 60, [99]), // unknown task
    proposal(3, '2026-11-30', '23:30', 60, [1]), // runs past midnight
  ]);
  assert.equal(accepted.length, 0);
  assert.equal(rejected.length, 4);
});

test('validator drops unknown ids with a warning and flags work after its deadline', () => {
  const { accepted } = validator().validate([
    proposal(0, '2026-11-30', '18:00', 60, [1, 99], { resourceIds: [5, 77] }),
    proposal(1, '2026-12-07', '18:00', 60, [1]), // task 1 is due 2026-12-02
  ]);
  assert.deepEqual(accepted[0].taskIds, [1]);
  assert.deepEqual(accepted[0].resourceIds, [5]);
  assert.equal(accepted[0].warnings[0].type, 'unknown_task');
  assert.equal(accepted[1].warnings[0].type, 'after_deadline');
});

test('builder keeps valid AI sessions, removes invalid ones and fills the gaps', () => {
  const built = new ProposalBuilder().build({
    plan, today: '2026-11-30', ...range, tasks, calendar, keptSessions: [], freeByDay, resourceIds: new Set(),
    proposed: [proposal(0, '2026-11-30', '18:00', 60, [1]), proposal(1, '2026-11-30', '03:00', 60, [1])],
    malformed: [{ index: 2, reason: 'Malformed session', session: {} }],
  });
  assert.equal(built.summary.aiSessionCount, 1);
  assert.deepEqual(built.rejected.map((r) => r.index), [1, 2]);
  assert.equal(built.summary.fillMinutes, 90); // task 2 was left for the scheduler
  assert.equal(built.summary.fullyScheduled, true);
  assert.deepEqual(built.sessions.map((s) => s.source), ['ai', 'scheduler', 'scheduler']);
  assert.equal(built.conflicts.length, 0);
});

test('parseJsonReply copes with code fences and surrounding prose', () => {
  assert.deepEqual(parseJsonReply('{"a":1}'), { a: 1 });
  assert.deepEqual(parseJsonReply('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonReply('Here you go: {"a":1} Hope that helps!'), { a: 1 });
  assert.throws(() => parseJsonReply('no json here'), SyntaxError);
});

test('AI output schemas enforce the expected shape', () => {
  const session = { date: '2026-12-01', startTime: '18:00', durationMinutes: 60, taskIds: [1], focus: 'Read' };
  assert.ok(aiSessionSchema.safeParse(session).success);
  assert.equal(aiSessionSchema.safeParse({ ...session, startTime: 'evening' }).success, false);
  assert.equal(aiPlanEnvelopeSchema.safeParse({ sessions: [], assumptions: [] }).success, false); // assumptions required
  assert.ok(aiPlanEnvelopeSchema.safeParse({ sessions: [{ anything: true }], assumptions: ['x'] }).success);
});

test('the offline mock provider produces a proposal that passes validation', async () => {
  const { text } = await new FakeProvider().generateText({ context: mockContext });
  const { accepted, rejected } = validator().validate(itemsFrom(text));
  assert.equal(rejected.length, 0);
  const task2Minutes = accepted.filter((s) => s.taskIds.includes(2)).reduce((n, s) => n + s.durationMinutes, 0);
  assert.equal(task2Minutes, 90);
});

test('sloppy mock output is caught by validation and covered by the scheduler', async () => {
  const { text } = await new FakeProvider({ mode: 'sloppy' }).generateText({ context: mockContext });
  const built = new ProposalBuilder().build({
    plan, today: '2026-11-30', ...range, tasks, calendar, keptSessions: [], freeByDay,
    resourceIds: new Set([5]), proposed: itemsFrom(text),
  });
  assert.equal(built.rejected.length, 2);
  assert.equal(built.summary.fullyScheduled, true);
  assert.ok(built.sessions.some((s) => s.source === 'scheduler'));
});