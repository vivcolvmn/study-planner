import test from 'node:test';
import assert from 'node:assert/strict';
import { Outcome, Subject } from '../src/domain/subject.js';
import { ProgressTracker } from '../src/domain/progressTracker.js';
import { Task } from '../src/domain/task.js';
import { DomainError } from '../src/domain/errors.js';

test('an outcome validates itself and knows when its target date has passed', () => {
  assert.throws(() => new Outcome({ description: '  ' }), DomainError);
  assert.throws(() => new Outcome({ description: 'Solve equations', priority: 4 }), DomainError);
  const outcome = new Outcome({ id: 1, description: 'Solve equations', priority: 1, targetDate: '2026-12-10' });
  assert.equal(outcome.priorityLabel, 'High');
  assert.equal(outcome.isPastTarget('2026-12-10'), false);
  assert.equal(outcome.isPastTarget('2026-12-11'), true);
  assert.equal(outcome.daysUntilTarget('2026-12-07'), 3);
  assert.equal(outcome.daysUntilTarget('2026-12-12'), -2);
  assert.equal(new Outcome({ description: 'No date' }).daysUntilTarget('2026-12-07'), null);
});

test('a subject orders its outcomes by urgency and finds the next target', () => {
  const subject = new Subject({
    id: 1,
    name: 'Biology',
    outcomes: [
      { id: 1, description: 'Low, early', priority: 3, targetDate: '2026-12-01' },
      { id: 2, description: 'High, late', priority: 1, targetDate: '2026-12-20' },
      { id: 3, description: 'High, early', priority: 1, targetDate: '2026-12-05' },
      { id: 4, description: 'High, no date', priority: 1 },
    ],
  });
  assert.deepEqual(subject.outcomesByUrgency().map((o) => o.id), [3, 2, 4, 1]);
  assert.equal(subject.nextTarget('2026-12-03').id, 3);
  assert.equal(subject.nextTarget('2026-12-25'), null);
  assert.equal(subject.findOutcome(2).description, 'High, late');
  assert.equal(subject.findOutcome(99), null);
  assert.equal(subject.outcomes[0].subjectId, 1);
});

test('subjects are built from database rows and reject a missing name', () => {
  const subject = Subject.fromRow({
    id: 5,
    name: ' Chemistry ',
    description: null,
    color: '#2f855a',
    outcomes: [{ id: 9, subjectId: 5, description: 'Balance equations', priority: 2, targetDate: null, createdAt: 'x' }],
  });
  assert.equal(subject.name, 'Chemistry');
  assert.equal(subject.outcomes.length, 1);
  assert.throws(() => Subject.fromRow({ id: 6, name: '   ', outcomes: [] }), DomainError);
});

test('the progress tracker accepts subject objects and plain rows alike', () => {
  const row = {
    id: 1, name: 'Biology', color: null,
    outcomes: [{ id: 10, description: 'Respiration', priority: 1, targetDate: '2026-12-01' }],
  };
  const tasks = [new Task({ id: 1, subjectId: 1, outcomeId: 10, title: 'Read', estimatedMinutes: 60, deadline: '2026-12-05' })];
  const options = { tasks, sessions: [], today: '2026-12-02' };
  const fromRows = new ProgressTracker({ ...options, subjects: [row] }).report();
  const fromObjects = new ProgressTracker({ ...options, subjects: [Subject.fromRow(row)] }).report();
  assert.deepEqual(fromObjects, fromRows);
  assert.equal(fromRows.subjects[0].outcomes[0].overdue, true);
});