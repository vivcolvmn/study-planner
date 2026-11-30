import test from 'node:test';
import assert from 'node:assert/strict';
import { Task } from '../src/domain/task.js';
import { AvailabilityCalendar } from '../src/domain/availabilityCalendar.js';
import { freeWindowsByDay, describeFreeWindows } from '../src/domain/freeTime.js';
import { SuggestionValidator, suggestionKey } from '../src/domain/suggestionValidator.js';
import { FakeProvider } from '../src/ai/FakeProvider.js';
import {
  parsePayload, aiSuggestionSchema, aiSuggestionEnvelopeSchema, resolveSuggestionSchema,
} from '../src/validation/suggestionSchemas.js';

const weekly = (weekday, startTime, endTime) => ({ kind: 'weekly', weekday, startTime, endTime, available: true });
// Mondays 18:00-20:00 and Wednesdays 18:00-19:00. 2026-11-30 is a Monday.
const calendar = new AvailabilityCalendar([weekly(1, '18:00', '20:00'), weekly(3, '18:00', '19:00')]);
const task = (id, minutes, deadline, extra = {}) =>
  new Task({ id, subjectId: 1, title: `Task ${id}`, estimatedMinutes: minutes, deadline, ...extra });

const tasks = [
  task(1, 120, '2026-12-02'),                                    // open, can be split
  task(2, 60, '2026-11-20', { status: 'complete' }),             // finished, long past its deadline
  task(3, 90, null),                                             // container for task 4
  task(4, 60, null, { parentTaskId: 3 }),                        // open subtask
];
const outcomes = [{ id: 10, priority: 2 }, { id: 11, priority: 1 }];
const range = { from: '2026-11-30', to: '2026-12-09' };
const freeByDay = freeWindowsByDay({ calendar, keptSessions: [], today: '2026-11-30', ...range });

const build = (existingKeys = new Set(), limit = 6) =>
  new SuggestionValidator({ tasks, outcomes, freeByDay, ...range, existingKeys, limit });
const item = (index, kind, title, payload = null) => ({ index, kind, title, rationale: '', payload });
const breakDown = (taskId, ...minutes) => ({
  taskId, subtasks: minutes.map((m, i) => ({ title: `Step ${i + 1}`, estimatedMinutes: m })),
});
const review = (startTime, taskIds, date = '2026-11-30') =>
  ({ date, startTime, durationMinutes: 30, taskIds, focus: 'Review' });

test('break-down suggestions must target an open, top-level task', () => {
  const { accepted, rejected } = build().validate([
    item(0, 'break_down', 'Split task 1', breakDown(1, 40, 40, 40)),
    item(1, 'break_down', 'Split a missing task', breakDown(99, 30, 30)),
    item(2, 'break_down', 'Split a finished task', breakDown(2, 30, 30)),
    item(3, 'break_down', 'Split a container', breakDown(3, 30, 30)),
    item(4, 'break_down', 'Split a subtask', breakDown(4, 30, 30)),
  ]);
  assert.deepEqual(accepted.map((s) => s.index), [0]);
  assert.deepEqual(rejected.map((r) => r.index), [1, 2, 3, 4]);
  assert.equal(accepted[0].warnings.length, 0);
});

test('steps that do not add up to the task estimate raise a warning', () => {
  const { accepted } = build().validate([item(0, 'break_down', 'Split task 1', breakDown(1, 10, 10))]);
  assert.equal(accepted[0].warnings[0].type, 'estimate_mismatch');
});

test('priority suggestions must actually change a known outcome', () => {
  const { accepted, rejected } = build().validate([
    item(0, 'prioritize', 'Already top priority', { outcomeId: 11, priority: 1 }),
    item(1, 'prioritize', 'Raise outcome 10', { outcomeId: 10, priority: 1 }),
    item(2, 'prioritize', 'Unknown outcome', { outcomeId: 99, priority: 1 }),
  ]);
  assert.deepEqual(accepted.map((s) => s.index), [1]);
  assert.deepEqual(rejected.map((r) => r.index), [0, 2]);
});

test('review suggestions must fit free time, and may cover finished tasks', () => {
  const { accepted, rejected } = build().validate([
    item(0, 'review', 'Review task 2', review('18:00', [2])),
    item(1, 'review', 'Review at night', review('03:00', [2])),
    item(2, 'review', 'Review overlapping the first', review('18:15', [2])),
    item(3, 'review', 'Review an unknown task', review('19:00', [99])),
  ]);
  assert.deepEqual(accepted.map((s) => s.index), [0]);
  assert.deepEqual(rejected.map((r) => r.index), [1, 2, 3]);
  assert.equal(accepted[0].warnings.length, 0); // task 2's old deadline is not a problem once it is finished
});

test('repeats are filtered, only one focus interval is kept, and the total is capped', () => {
  const existing = new Set([suggestionKey('break_down', { taskId: 1 }, 'x')]);
  const result = build(existing).validate([
    item(0, 'break_down', 'Split task 1 again', breakDown(1, 40, 40, 40)),
    item(1, 'focus_interval', '25 and 5', { workMinutes: 25, breakMinutes: 5 }),
    item(2, 'focus_interval', '45 and 10', { workMinutes: 45, breakMinutes: 10 }),
    item(3, 'other', 'Take a walk'),
    item(4, 'other', 'Take a walk!'),
  ]);
  assert.deepEqual(result.accepted.map((s) => s.index), [1, 3]);
  assert.equal(result.duplicates, 3);

  const many = Array.from({ length: 8 }, (_, i) => item(i, 'other', `Idea number ${i}`));
  const capped = build(new Set(), 3).validate(many);
  assert.equal(capped.accepted.length, 3);
  assert.equal(capped.rejected.length, 5);
});

test('payload and request schemas enforce the expected shapes', () => {
  assert.ok(parsePayload('focus_interval', { workMinutes: 25, breakMinutes: 5 }).success);
  assert.equal(parsePayload('focus_interval', { workMinutes: 500, breakMinutes: 5 }).success, false);
  assert.equal(parsePayload('break_down', { taskId: 1, subtasks: [{ title: 'Only one', estimatedMinutes: 30 }] }).success, false);
  assert.equal(parsePayload('review', { date: '2026-12-01', startTime: '6pm', durationMinutes: 30, taskIds: [1], focus: 'x' }).success, false);
  assert.equal(parsePayload('other', undefined).data, null);
  assert.ok(aiSuggestionSchema.safeParse({ kind: 'review', title: 'Review', payload: {} }).success); // payload is checked separately
  assert.equal(aiSuggestionSchema.safeParse({ kind: 'party', title: 'x' }).success, false);
  assert.ok(aiSuggestionEnvelopeSchema.safeParse({ suggestions: [{ anything: true }] }).success);
});

test('resolving needs a valid action, and changes only when adapting', () => {
  assert.ok(resolveSuggestionSchema.safeParse({ action: 'accept' }).success);
  assert.equal(resolveSuggestionSchema.safeParse({ action: 'adapt' }).success, false);
  assert.ok(resolveSuggestionSchema.safeParse({ action: 'adapt', changes: { payload: { workMinutes: 40 } } }).success);
  assert.equal(resolveSuggestionSchema.safeParse({ action: 'accept', changes: { title: 'x' } }).success, false);
  assert.equal(resolveSuggestionSchema.safeParse({ action: 'delete' }).success, false);
});

const mockContext = {
  kind: 'suggestions',
  tasks: [
    { id: 1, title: 'Task 1', estimatedMinutes: 120, canBreakDown: true },
    { id: 4, title: 'Task 4', estimatedMinutes: 60, canBreakDown: false },
  ],
  recentlyCompleted: [{ id: 2, title: 'Task 2' }],
  freeWindows: describeFreeWindows(freeByDay),
  progress: { outcomes: [{ id: 10, description: 'Respiration', priority: 2, overdue: true }] },
};
const proposedFrom = (text) =>
  aiSuggestionEnvelopeSchema.parse(JSON.parse(text)).suggestions.map((raw, index) => {
    const parsed = aiSuggestionSchema.parse(raw);
    return { index, ...parsed, payload: parsePayload(parsed.kind, parsed.payload).data };
  });

test('the offline mock provider suggests one of each kind and passes validation', async () => {
  const { text } = await new FakeProvider().generateText({ context: mockContext });
  const { accepted, rejected } = build().validate(proposedFrom(text));
  assert.equal(rejected.length, 0);
  assert.deepEqual(accepted.map((s) => s.kind).sort(), ['break_down', 'focus_interval', 'prioritize', 'review']);
});

test('sloppy mock suggestions are caught by validation', async () => {
  const { text } = await new FakeProvider({ mode: 'sloppy' }).generateText({ context: mockContext });
  const { accepted, rejected } = build().validate(proposedFrom(text));
  assert.equal(rejected.length, 2);
  assert.equal(accepted.length, 4);
});