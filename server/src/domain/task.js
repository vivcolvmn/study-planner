import { DomainError } from './errors.js';
import { ProgressStatus, assertValidStatus } from './status.js';

export class Task {
  #id;
  #subjectId;
  #outcomeId;
  #parentTaskId;
  #title;
  #estimatedMinutes;
  #deadline;
  #status;
  #priority;
  #fallbackDeadline;

  constructor({
    id = null, subjectId = null, outcomeId = null, parentTaskId = null, title,
    estimatedMinutes = 30, deadline = null, status = ProgressStatus.NOT_STARTED,
    priority = 2, fallbackDeadline = null,
  }) {
    if (!title?.trim()) throw new DomainError('A task needs a title.');
    if (!Number.isInteger(estimatedMinutes) || estimatedMinutes < 5 || estimatedMinutes > 1440) {
      throw new DomainError('A task estimate must be 5 to 1440 whole minutes.');
    }
    if (![1, 2, 3].includes(priority)) throw new DomainError('Priority must be 1, 2 or 3.');
    assertValidStatus(status);

    this.#id = id;
    this.#subjectId = subjectId;
    this.#outcomeId = outcomeId;
    this.#parentTaskId = parentTaskId;
    this.#title = title.trim();
    this.#estimatedMinutes = estimatedMinutes;
    this.#deadline = deadline;
    this.#status = status;
    this.#priority = priority;
    this.#fallbackDeadline = fallbackDeadline;
  }

  get id() { return this.#id; }
  get subjectId() { return this.#subjectId; }
  get outcomeId() { return this.#outcomeId; }
  get parentTaskId() { return this.#parentTaskId; }
  get title() { return this.#title; }
  get estimatedMinutes() { return this.#estimatedMinutes; }
  get deadline() { return this.#deadline; }
  get status() { return this.#status; }
  get priority() { return this.#priority; }

  // Own deadline, else the outcome's target date (supplied by the caller), else null.
  effectiveDeadline() {
    return this.#deadline ?? this.#fallbackDeadline;
  }

  remainingMinutes() {
    return this.#status === ProgressStatus.COMPLETE ? 0 : this.#estimatedMinutes;
  }

  isOverdue(today) {
    const due = this.effectiveDeadline();
    return this.#status !== ProgressStatus.COMPLETE && due !== null && due < today;
  }

  // Rule: a parent task cannot be completed while any of its subtasks is unfinished.
  transitionTo(next, { subtasks = [] } = {}) {
    assertValidStatus(next);
    if (next === ProgressStatus.COMPLETE && subtasks.some((s) => s.status !== ProgressStatus.COMPLETE)) {
      throw new DomainError('Complete all subtasks before completing this task.', 'OPEN_SUBTASKS');
    }
    this.#status = next;
    return this;
  }

    // Tasks that do the work themselves, as opposed to containers for subtasks.
  static leaves(tasks) {
    const parentIds = new Set(tasks.map((t) => t.parentTaskId).filter((id) => id !== null));
    return tasks.filter((t) => !parentIds.has(t.id));
  }

  // Work that can be placed on the calendar: unfinished tasks that are not containers.
  static schedulable(tasks) {
    return Task.leaves(tasks).filter((t) => t.status !== ProgressStatus.COMPLETE);
  }

  static fromRow(row, { priority = 2, fallbackDeadline = null } = {}) {
    return new Task({ ...row, priority, fallbackDeadline });
  }

  toJSON() {
    return {
      id: this.#id, title: this.#title, estimatedMinutes: this.#estimatedMinutes,
      deadline: this.#deadline, status: this.#status, priority: this.#priority,
    };
  }
}