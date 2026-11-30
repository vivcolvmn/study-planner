import { DomainError } from './errors.js';
import { ProgressStatus, assertValidStatus } from './status.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SOURCES = ['manual', 'ai', 'scheduler'];

export class StudySession {
  #id;
  #date;
  #startMinutes;
  #durationMinutes;
  #status;
  #source;
  #locked;
  #taskIds;

  constructor({
    id = null, date, startMinutes, durationMinutes,
    status = ProgressStatus.NOT_STARTED, source = 'manual', locked = false, taskIds = [],
  }) {
    StudySession.#validateSlot(date, startMinutes, durationMinutes);
    assertValidStatus(status);
    if (!SOURCES.includes(source)) throw new DomainError(`Unknown session source: ${source}`);
    this.#id = id;
    this.#date = date;
    this.#startMinutes = startMinutes;
    this.#durationMinutes = durationMinutes;
    this.#status = status;
    this.#source = source;
    this.#locked = locked;
    this.#taskIds = [...taskIds];
  }

  static #validateSlot(date, startMinutes, durationMinutes) {
    if (!ISO_DATE.test(date ?? '')) throw new DomainError('A session needs a valid date.');
    if (!Number.isInteger(startMinutes) || startMinutes < 0 || startMinutes > 1439) {
      throw new DomainError('Start time must be within the day.');
    }
    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 480) {
      throw new DomainError('A session must be 5 to 480 minutes long.');
    }
    if (startMinutes + durationMinutes > 1440) {
      throw new DomainError('A session cannot run past midnight.');
    }
  }

  get id() { return this.#id; }
  get date() { return this.#date; }
  get startMinutes() { return this.#startMinutes; }
  get durationMinutes() { return this.#durationMinutes; }
  get endMinutes() { return this.#startMinutes + this.#durationMinutes; }
  get status() { return this.#status; }
  get source() { return this.#source; }
  get locked() { return this.#locked; }
  get taskIds() { return [...this.#taskIds]; }

  // A kept session survives re-planning: the learner locked or edited it,
  // or work on it has already begun.
  isKept() {
    return this.#locked || this.#source === 'manual' || this.#status !== ProgressStatus.NOT_STARTED;
  }

  overlaps(other) {
    return this.#date === other.date && this.#startMinutes < other.endMinutes && other.startMinutes < this.endMinutes;
  }

  isOverdue(today, nowMinutes = 0) {
    if (this.#status === ProgressStatus.COMPLETE) return false;
    return this.#date < today || (this.#date === today && this.endMinutes <= nowMinutes);
  }

  transitionTo(next) {
    assertValidStatus(next);
    this.#status = next;
    return this;
  }

  // Moving a session is a learner edit, so it locks the session against re-planning.
  moveTo({ date = this.#date, startMinutes = this.#startMinutes } = {}) {
    this.#assertEditable();
    StudySession.#validateSlot(date, startMinutes, this.#durationMinutes);
    this.#date = date;
    this.#startMinutes = startMinutes;
    this.#locked = true;
    return this;
  }

  resize(durationMinutes) {
    this.#assertEditable();
    StudySession.#validateSlot(this.#date, this.#startMinutes, durationMinutes);
    this.#durationMinutes = durationMinutes;
    this.#locked = true;
    return this;
  }

  lock() { this.#locked = true; return this; }
  unlock() { this.#locked = false; return this; }

  #assertEditable() {
    if (this.#status === ProgressStatus.COMPLETE) {
      throw new DomainError('Completed sessions cannot be changed. Reopen the session first.', 'SESSION_COMPLETE');
    }
  }

  toJSON() {
    return {
      id: this.#id, date: this.#date, startMinutes: this.#startMinutes,
      durationMinutes: this.#durationMinutes, status: this.#status,
      source: this.#source, locked: this.#locked, taskIds: [...this.#taskIds],
    };
  }
}