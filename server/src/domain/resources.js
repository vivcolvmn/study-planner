import { DomainError } from './errors.js';

const roundUp5 = (minutes) => Math.ceil(minutes / 5) * 5;

// Abstract base class. Subclasses override `type` and `estimateMinutes()`.
export class Resource {
  #id;
  #subjectId;
  #outcomeId;
  #title;
  #url;
  #notes;
  #statedMinutes;

  constructor({ id = null, subjectId = null, outcomeId = null, title, url = null, notes = null, estimatedMinutes = null }) {
    if (new.target === Resource) {
      throw new TypeError('Resource is abstract. Use Reading, Video, Note or Exercise.');
    }
    if (!title?.trim()) throw new DomainError('A resource needs a title.');
    this.#id = id;
    this.#subjectId = subjectId;
    this.#outcomeId = outcomeId;
    this.#title = title.trim();
    this.#url = url;
    this.#notes = notes;
    this.#statedMinutes = estimatedMinutes;
  }

  get id() { return this.#id; }
  get subjectId() { return this.#subjectId; }
  get outcomeId() { return this.#outcomeId; }
  get title() { return this.#title; }
  get url() { return this.#url; }
  get notes() { return this.#notes; }
  get statedMinutes() { return this.#statedMinutes; }

  get type() { throw new Error('Subclasses must define type.'); }
  estimateMinutes() { throw new Error('Subclasses must define estimateMinutes().'); }

  toJSON() {
    return {
      id: this.#id, type: this.type, title: this.#title, url: this.#url,
      estimatedMinutes: this.estimateMinutes(),
    };
  }

  static fromRow(row) {
    const Type = TYPES[row.type];
    if (!Type) throw new DomainError(`Unknown resource type: ${row.type}`);
    return new Type(row);
  }
}

export class Reading extends Resource {
  get type() { return 'reading'; }
  estimateMinutes() { return roundUp5(this.statedMinutes ?? 30); }
}

// Videos take longer than their runtime once you pause and take notes: +25%.
export class Video extends Resource {
  get type() { return 'video'; }
  estimateMinutes() { return roundUp5((this.statedMinutes ?? 20) * 1.25); }
}

export class Note extends Resource {
  get type() { return 'note'; }
  estimateMinutes() { return roundUp5(this.statedMinutes ?? 10); }
}

// Exercises need time to check answers: +15%.
export class Exercise extends Resource {
  get type() { return 'exercise'; }
  estimateMinutes() { return roundUp5((this.statedMinutes ?? 30) * 1.15); }
}

const TYPES = { reading: Reading, video: Video, note: Note, exercise: Exercise };