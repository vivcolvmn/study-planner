import { Task } from './task.js';
import { ProposalValidator } from './proposalValidator.js';

const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Two suggestions with the same key count as repeats of each other.
export function suggestionKey(kind, payload, title) {
  switch (kind) {
    case 'break_down': return `break_down:${payload.taskId}`;
    case 'prioritize': return `prioritize:${payload.outcomeId}`;
    case 'focus_interval': return 'focus_interval';
    default: return `${kind}:${normalize(title)}`;
  }
}

// Checks AI suggestions (already shape-checked) against the learner's real plan.
// The AI only proposes: anything that does not fit is rejected with a reason.
export class SuggestionValidator {
  #open;
  #outcomes;
  #seen;
  #limit;
  #slots;

  // tasks: every Task in the plan. outcomes: [{ id, priority }].
  constructor({ tasks, outcomes, freeByDay, from, to, existingKeys = new Set(), limit = 6 }) {
    this.#open = new Map(Task.schedulable(tasks).map((t) => [t.id, t]));
    this.#outcomes = new Map(outcomes.map((o) => [o.id, o]));
    this.#seen = new Set(existingKeys);
    this.#limit = limit;
    // Review sessions may cover finished tasks, so every leaf task is allowed here.
    this.#slots = new ProposalValidator({
      freeByDay, from, to, tasksById: new Map(Task.leaves(tasks).map((t) => [t.id, t])), resourceIds: new Set(),
    });
  }

  // items: [{ index, kind, title, rationale, payload }]
  validate(items) {
    const accepted = [];
    const rejected = [];
    let duplicates = 0;

    for (const item of items) {
      const key = suggestionKey(item.kind, item.payload, item.title);
      if (this.#seen.has(key)) { duplicates += 1; continue; }
      if (accepted.length >= this.#limit) {
        rejected.push({ index: item.index, reason: `Only ${this.#limit} suggestions are kept per request.`, suggestion: item });
        continue;
      }
      const result = this.#check(item);
      if (result.error) {
        rejected.push({ index: item.index, reason: result.error, suggestion: item });
        continue;
      }
      this.#seen.add(key);
      accepted.push({
        index: item.index, kind: item.kind, title: item.title, rationale: item.rationale,
        payload: result.payload, warnings: result.warnings ?? [],
      });
    }
    return { accepted, rejected, duplicates };
  }

  #check(item) {
    const p = item.payload;
    switch (item.kind) {
      case 'break_down': {
        const task = this.#open.get(p.taskId);
        if (!task) return { error: 'It targets a task that is unknown, finished, or already split into subtasks.' };
        if (task.parentTaskId !== null) return { error: 'It targets a task that is already a subtask.' };
        const total = p.subtasks.reduce((n, s) => n + s.estimatedMinutes, 0);
        const warnings = [];
        if (Math.abs(total - task.estimatedMinutes) > task.estimatedMinutes * 0.25) {
          warnings.push({
            type: 'estimate_mismatch',
            message: `The steps add up to ${total} minutes, but "${task.title}" is estimated at ${task.estimatedMinutes}.`,
          });
        }
        return { payload: p, warnings };
      }
      case 'prioritize': {
        const outcome = this.#outcomes.get(p.outcomeId);
        if (!outcome) return { error: 'It targets an outcome that does not exist.' };
        if (outcome.priority === p.priority) return { error: 'It would not change the outcome\'s priority.' };
        return { payload: p };
      }
      case 'review': {
        const { accepted, rejected } = this.#slots.validate([{
          index: 0, date: p.date, startTime: p.startTime, durationMinutes: p.durationMinutes,
          taskIds: p.taskIds, resourceIds: [], focus: p.focus, rationale: '',
        }]);
        if (rejected.length) return { error: rejected[0].reason };
        const s = accepted[0];
        return {
          payload: { date: s.date, startTime: s.startTime, durationMinutes: s.durationMinutes, taskIds: s.taskIds, focus: s.focus },
          warnings: s.warnings,
        };
      }
      default:
        return { payload: item.kind === 'focus_interval' ? p : null };
    }
  }
}