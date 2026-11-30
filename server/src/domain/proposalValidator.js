import { DomainError } from './errors.js';
import { StudySession } from './studySession.js';
import { toMinutes } from './dates.js';
import { subtractIntervals } from './availabilityCalendar.js';

// Checks AI-proposed sessions against the learner's real constraints. The AI only
// proposes: anything that does not fit is rejected with a reason the learner can read.
export class ProposalValidator {
  #free;
  #from;
  #to;
  #tasks;
  #resourceIds;

  // freeByDay: from freeWindowsByDay. tasksById: Map of unfinished Task objects.
  constructor({ freeByDay, from, to, tasksById, resourceIds }) {
    this.#free = new Map([...freeByDay].map(([date, windows]) => [date, windows.map((w) => ({ ...w }))]));
    this.#from = from;
    this.#to = to;
    this.#tasks = tasksById;
    this.#resourceIds = resourceIds;
  }

  // items: [{ index, date, startTime, durationMinutes, taskIds, resourceIds, focus, rationale }]
  validate(items) {
    const accepted = [];
    const rejected = [];
    // Earlier sessions claim time first, so the outcome does not depend on the AI's ordering.
    const ordered = [...items].sort(
      (a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || a.index - b.index,
    );
    for (const item of ordered) {
      const result = this.#check(item);
      if (result.error) rejected.push({ index: item.index, reason: result.error, session: item });
      else accepted.push(result.session);
    }
    rejected.sort((a, b) => a.index - b.index);
    return { accepted, rejected };
  }

  #check(item) {
    if (item.date < this.#from || item.date > this.#to) {
      return { error: `${item.date} is outside the days this plan can use (${this.#from} to ${this.#to}).` };
    }

    let slot;
    try {
      slot = new StudySession({
        date: item.date,
        startMinutes: toMinutes(item.startTime),
        durationMinutes: item.durationMinutes,
        source: 'ai',
      });
    } catch (err) {
      if (err instanceof DomainError) return { error: err.message };
      throw err;
    }

    const taskIds = [...new Set(item.taskIds)].filter((id) => this.#tasks.has(id));
    if (!taskIds.length) {
      return { error: 'It does not reference an unfinished task from this plan.' };
    }

    const fits = (this.#free.get(item.date) ?? []).some(
      (w) => w.start <= slot.startMinutes && w.end >= slot.endMinutes,
    );
    if (!fits) {
      return { error: `${item.startTime} for ${item.durationMinutes} minutes does not fit in your free time on ${item.date}.` };
    }
    this.#free.set(
      item.date,
      subtractIntervals(this.#free.get(item.date), [{ start: slot.startMinutes, end: slot.endMinutes }]),
    );

    const warnings = [];
    const unknown = new Set(item.taskIds).size - taskIds.length;
    if (unknown > 0) {
      warnings.push({ type: 'unknown_task', message: `Ignored ${unknown} task id(s) that are not unfinished tasks of this plan.` });
    }
    for (const taskId of taskIds) {
      const task = this.#tasks.get(taskId);
      const due = task.effectiveDeadline();
      if (due && due < item.date && task.status !== 'complete') {
        warnings.push({ type: 'after_deadline', taskId, message: `"${task.title}" is due ${due}, before this session.` });
      }
    }

    return {
      session: {
        index: item.index,
        date: item.date,
        startTime: item.startTime,
        startMinutes: slot.startMinutes,
        durationMinutes: item.durationMinutes,
        taskIds,
        resourceIds: [...new Set(item.resourceIds)].filter((id) => this.#resourceIds.has(id)),
        focus: item.focus,
        rationale: item.rationale,
        warnings,
        source: 'ai',
      },
    };
  }
}