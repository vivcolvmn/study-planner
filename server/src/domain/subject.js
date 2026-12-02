import { DomainError } from './errors.js';
import { daysBetween } from './dates.js';

const PRIORITY_LABELS = { 1: 'High', 2: 'Medium', 3: 'Low' };

// Something the learner wants to be able to do by the end of a subject.
export class Outcome {
  #id;
  #subjectId;
  #description;
  #priority;
  #targetDate;

  constructor({ id = null, subjectId = null, description, priority = 2, targetDate = null }) {
    if (!description?.trim()) throw new DomainError('An outcome needs a description.');
    if (![1, 2, 3].includes(priority)) throw new DomainError('Priority must be 1 (high), 2 (medium) or 3 (low).');
    this.#id = id;
    this.#subjectId = subjectId;
    this.#description = description.trim();
    this.#priority = priority;
    this.#targetDate = targetDate;
  }

  get id() { return this.#id; }
  get subjectId() { return this.#subjectId; }
  get description() { return this.#description; }
  get priority() { return this.#priority; }
  get priorityLabel() { return PRIORITY_LABELS[this.#priority]; }
  get targetDate() { return this.#targetDate; }

  isPastTarget(today) {
    return this.#targetDate !== null && this.#targetDate < today;
  }

  // Days from `today` until the target date (negative once it has passed); null with no target date.
  daysUntilTarget(today) {
    return this.#targetDate === null ? null : daysBetween(today, this.#targetDate);
  }

  static fromRow(row) {
    return new Outcome(row);
  }

  toJSON() {
    return {
      id: this.#id, subjectId: this.#subjectId, description: this.#description,
      priority: this.#priority, targetDate: this.#targetDate,
    };
  }
}

// A course or topic. It owns its learning outcomes.
export class Subject {
  #id;
  #name;
  #description;
  #color;
  #outcomes;

  constructor({ id = null, name, description = null, color = null, outcomes = [] }) {
    if (!name?.trim()) throw new DomainError('A subject needs a name.');
    this.#id = id;
    this.#name = name.trim();
    this.#description = description;
    this.#color = color;
    this.#outcomes = outcomes.map((o) => (o instanceof Outcome ? o : new Outcome({ ...o, subjectId: id })));
  }

  get id() { return this.#id; }
  get name() { return this.#name; }
  get description() { return this.#description; }
  get color() { return this.#color; }
  get outcomes() { return [...this.#outcomes]; }

  findOutcome(id) {
    return this.#outcomes.find((o) => o.id === id) ?? null;
  }

  // The order to tackle outcomes: higher priority first, then the earlier target date.
  outcomesByUrgency() {
    const far = '9999-12-31';
    return [...this.#outcomes].sort(
      (a, b) =>
        a.priority - b.priority ||
        (a.targetDate ?? far).localeCompare(b.targetDate ?? far) ||
        (a.id ?? 0) - (b.id ?? 0),
    );
  }

  // The outcome whose target date is coming up soonest (today counts), or null.
  nextTarget(today) {
    return (
      this.#outcomes
        .filter((o) => o.targetDate !== null && o.targetDate >= today)
        .sort((a, b) => a.targetDate.localeCompare(b.targetDate))[0] ?? null
    );
  }

  static fromRow(row) {
    return new Subject(row);
  }

  toJSON() {
    return {
      id: this.#id, name: this.#name, description: this.#description,
      color: this.#color, outcomes: this.#outcomes,
    };
  }
}