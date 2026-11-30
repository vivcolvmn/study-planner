import test from 'node:test';
import assert from 'node:assert/strict';
import { ProgressTracker } from '../src/domain/progressTracker.js';
import { Task } from '../src/domain/task.js';
import { StudySession } from '../src/domain/studySession.js';

const task = (id, fields) =>
  new Task({ id, subjectId: 1, title: `Task ${id}`, estimatedMinutes: 30, ...fields });
const session = (fields) =>
  new StudySession({ startMinutes: 1080, durationMinutes: 60, ...fields });

const subjects = [
  {
    id: 1, name: 'Biology', color: null,
    outcomes: [
      { id: 10, description: 'Respiration', priority: 1, targetDate: '2026-12-01' },
      { id: 11, description: 'Photosynthesis', priority: 2, targetDate: null },
    ],
  },
  { id: 2, name: 'History', color: null, outcomes: [] },
];

// Subtasks 2 and 3 carry their parent's outcome, as the repository provides.
const tasks = [
  task(1, { outcomeId: 10, estimatedMinutes: 60, deadline: '2026-12-05' }),
  task(2, { outcomeId: 10, parentTaskId: 1, status: 'complete' }),
  task(3, { outcomeId: 10, parentTaskId: 1, status: 'in_progress', fallbackDeadline: '2026-12-05' }),
  task(4, { outcomeId: 11, estimatedMinutes: 60, deadline: '2026-11-30' }),
  task(5, { subjectId: 2, estimatedMinutes: 40, deadline: '2026-12-04' }),
  task(6, { subjectId: 2, estimatedMinutes: 20, status: 'complete' }),
  task(7, { subjectId: 2, estimatedMinutes: 90, deadline: '2026-12-20' }),
];

const sessions = [
  session({ id: 1, date: '2026-12-01', status: 'complete' }),
  session({ id: 2, date: '2026-12-01', startMinutes: 1200, durationMinutes: 30 }),
  session({ id: 3, date: '2026-12-02', startMinutes: 480 }),
  session({ id: 4, date: '2026-12-02' }),
  session({ id: 5, date: '2026-12-10' }),
];

// Wednesday 2026-12-02, 10:00
const report = new ProgressTracker({ tasks, sessions, subjects, today: '2026-12-02', nowMinutes: 600 }).report();

test('rolls task progress up by plan, subject and outcome', () => {
  assert.equal(report.overall.taskCount, 6); // the container task is counted through its subtasks
  assert.deepEqual([report.overall.complete, report.overall.inProgress, report.overall.notStarted], [2, 1, 3]);
  assert.equal(report.overall.percentComplete, 19);

  const [biology, history] = report.subjects;
  assert.equal(biology.percentComplete, 25);
  assert.equal(history.percentComplete, 13);

  const [respiration, photosynthesis] = biology.outcomes;
  assert.equal(respiration.taskCount, 2);
  assert.equal(respiration.percentComplete, 50);
  assert.equal(respiration.overdue, true); // target date passed with work still open
  assert.equal(photosynthesis.percentComplete, 0);
  assert.equal(photosynthesis.overdue, false);
});

test('flags overdue and upcoming work', () => {
  const { overdueTasks, upcomingTasks, missedSessions, upcomingSessions } = report.attention;
  assert.deepEqual(overdueTasks.map((t) => [t.id, t.daysOverdue]), [[4, 2]]);
  // Task 7 is due beyond the 7-day horizon, so it is not listed.
  assert.deepEqual(upcomingTasks.map((t) => [t.id, t.daysUntilDue]), [[5, 2], [3, 3]]);
  assert.deepEqual(missedSessions.map((s) => s.id), [2, 3]); // 3 ended earlier today
  assert.deepEqual(upcomingSessions.map((s) => s.id), [4]);
});

test('summarizes sessions and weekly progress', () => {
  assert.deepEqual(report.sessions, {
    total: 5, notStarted: 4, inProgress: 0, complete: 1, missed: 2,
    plannedMinutes: 270, completedMinutes: 60,
  });
  assert.deepEqual(report.timeline, [
    { weekStart: '2026-11-30', plannedMinutes: 210, completedMinutes: 60 },
    { weekStart: '2026-12-07', plannedMinutes: 60, completedMinutes: 0 },
  ]);
});

test('reports null percentages for empty plans', () => {
  const empty = new ProgressTracker({
    tasks: [], sessions: [], today: '2026-12-02',
    subjects: [{ id: 1, name: 'Empty', color: null, outcomes: [] }],
  }).report();
  assert.equal(empty.overall.percentComplete, null);
  assert.equal(empty.subjects[0].percentComplete, null);
  assert.deepEqual(empty.timeline, []);
});