import { Task } from './task.js';
import { StudySession } from './studySession.js';
import { Scheduler } from './scheduler.js';
import { ProposalValidator } from './proposalValidator.js';

// Turns an AI reply into a plan the learner can trust: validates every session,
// then lets the deterministic Scheduler cover whatever the AI left unscheduled.
export class ProposalBuilder {
  #scheduler;

  constructor(scheduler = new Scheduler()) {
    this.#scheduler = scheduler;
  }

  // proposed: shape-checked sessions [{ index, ... }]. malformed: sessions that failed the shape check.
  build({ plan, today, nowMinutes = 0, from, to, tasks, calendar, keptSessions, freeByDay, resourceIds, proposed, malformed = [] }) {
    const schedulable = Task.schedulable(tasks);
    const work = this.#scheduler.buildWork(schedulable, keptSessions, from, plan.endDate);

    const validator = new ProposalValidator({
      freeByDay, from, to, resourceIds, tasksById: new Map(schedulable.map((t) => [t.id, t])),
    });
    const { accepted, rejected: invalid } = validator.validate(proposed);
    const rejected = [...malformed, ...invalid].sort((a, b) => a.index - b.index);

    // AI sessions count as kept time while the Scheduler covers what is still unscheduled.
    const aiAsKept = accepted.map((s) => new StudySession({
      date: s.date, startMinutes: s.startMinutes, durationMinutes: s.durationMinutes, source: 'ai', taskIds: s.taskIds,
    }));
    const fill = this.#scheduler.generate({
      planStart: plan.startDate, planEnd: plan.endDate, today, nowMinutes, tasks, calendar,
      keptSessions: [...keptSessions, ...aiAsKept],
    });

    const sessions = [
      // eslint-disable-next-line no-unused-vars
      ...accepted.map(({ index, startMinutes, ...session }) => session),
      ...fill.sessions.map((s) => ({
        date: s.date,
        startTime: s.startTime,
        durationMinutes: s.durationMinutes,
        taskIds: s.taskIds,
        resourceIds: [],
        focus: null,
        rationale: 'Added by the built-in scheduler to cover work the AI proposal left unscheduled.',
        warnings: [],
        source: 'scheduler',
      })),
    ].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

    const aiMinutes = accepted.reduce((n, s) => n + s.durationMinutes, 0);
    const fillMinutes = fill.sessions.reduce((n, s) => n + s.durationMinutes, 0);

    const systemNotes = ['Every AI session was checked against your availability, existing sessions and plan dates before being shown.'];
    if (rejected.length) {
      systemNotes.push(`${rejected.length} proposed session(s) were removed because they did not fit (see "rejected").`);
    }
    if (fill.sessions.length) {
      systemNotes.push(`The built-in scheduler added ${fill.sessions.length} session(s) (${fillMinutes} minutes) for work the AI left unscheduled.`);
    }
    systemNotes.push('When a session lists several tasks, its minutes are split evenly between them to check coverage.');

    return {
      sessions,
      rejected,
      conflicts: fill.conflicts,
      systemNotes,
      summary: {
        taskCount: work.length,
        totalMinutesNeeded: work.reduce((n, w) => n + w.remaining, 0),
        aiSessionCount: accepted.length,
        aiMinutes,
        fillSessionCount: fill.sessions.length,
        fillMinutes,
        rejectedCount: rejected.length,
        warningCount: accepted.reduce((n, s) => n + s.warnings.length, 0),
        fullyScheduled: fill.summary.fullyScheduled,
      },
    };
  }
}