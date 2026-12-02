import { addDays, daysBetween, toHHMM, weekStartOf } from './dates.js';
import { Task } from './task.js';
import { ProgressStatus } from './status.js';
import { Subject } from './subject.js';

const { IN_PROGRESS, COMPLETE } = ProgressStatus;

const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : null);
const byDeadline = (a, b) =>
  a.effectiveDeadline().localeCompare(b.effectiveDeadline()) || a.priority - b.priority || a.id - b.id;
const bySlot = (a, b) => a.date.localeCompare(b.date) || a.startMinutes - b.startMinutes;

// Rolls task and session state up into the numbers the dashboard shows.
// Pure: it works on loaded domain objects and never touches the database.
export class ProgressTracker {
  #leaves;
  #sessions;
  #subjects;
  #today;
  #nowMinutes;
  #horizonEnd;
  #weekStartsOn;

  constructor({ tasks, sessions, subjects, today, nowMinutes = 0, upcomingDays = 7, weekStartsOn = 1 }) {
    // Tasks with subtasks are counted through their subtasks, so work is never counted twice.
    this.#leaves = Task.leaves(tasks);
    this.#sessions = sessions;
        // Accepts Subject objects or plain database rows, so every caller keeps working.
    this.#subjects = subjects.map((s) => (s instanceof Subject ? s : Subject.fromRow(s)));
    this.#today = today;
    this.#nowMinutes = nowMinutes;
    this.#horizonEnd = addDays(today, upcomingDays);
    this.#weekStartsOn = weekStartsOn;
  }

  report() {
    return {
      overall: this.#summarize(this.#leaves),
      subjects: this.#subjects.map((subject) => this.#subjectProgress(subject)),
      attention: this.#attention(),
      sessions: this.#sessionSummary(),
      timeline: this.#timeline(),
    };
  }

  #summarize(tasks) {
    const out = {
      taskCount: tasks.length, notStarted: 0, inProgress: 0, complete: 0,
      totalMinutes: 0, completedMinutes: 0,
    };
    for (const task of tasks) {
      out.totalMinutes += task.estimatedMinutes;
      if (task.status === COMPLETE) {
        out.complete += 1;
        out.completedMinutes += task.estimatedMinutes;
      } else if (task.status === IN_PROGRESS) {
        out.inProgress += 1;
      } else {
        out.notStarted += 1;
      }
    }
    out.percentComplete = percent(out.completedMinutes, out.totalMinutes);
    return out;
  }

  #subjectProgress(subject) {
    const tasks = this.#leaves.filter((t) => t.subjectId === subject.id);
    return {
      id: subject.id,
      name: subject.name,
      color: subject.color,
      ...this.#summarize(tasks),
      outcomes: subject.outcomes.map((outcome) => this.#outcomeProgress(outcome, tasks)),
    };
  }

  #outcomeProgress(outcome, subjectTasks) {
    const summary = this.#summarize(subjectTasks.filter((t) => t.outcomeId === outcome.id));
    const open = summary.taskCount - summary.complete;
    return {
      id: outcome.id,
      description: outcome.description,
      priority: outcome.priority,
      targetDate: outcome.targetDate,
      ...summary,
      overdue: outcome.isPastTarget(this.#today) && open > 0,
    };
  }

  #attention() {
    const dated = this.#leaves
      .filter((t) => t.status !== COMPLETE && t.effectiveDeadline() !== null)
      .sort(byDeadline);
    const taskView = (t) => ({
      id: t.id, title: t.title, subjectId: t.subjectId, outcomeId: t.outcomeId,
      status: t.status, estimatedMinutes: t.estimatedMinutes, deadline: t.effectiveDeadline(),
    });
    const overdueTasks = dated
      .filter((t) => t.isOverdue(this.#today))
      .map((t) => ({ ...taskView(t), daysOverdue: daysBetween(t.effectiveDeadline(), this.#today) }));
    const upcomingTasks = dated
      .filter((t) => !t.isOverdue(this.#today) && t.effectiveDeadline() <= this.#horizonEnd)
      .map((t) => ({ ...taskView(t), daysUntilDue: daysBetween(this.#today, t.effectiveDeadline()) }));

    const open = this.#sessions.filter((s) => s.status !== COMPLETE).sort(bySlot);
    const sessionView = (s) => ({
      id: s.id, date: s.date, startTime: toHHMM(s.startMinutes),
      durationMinutes: s.durationMinutes, status: s.status, taskIds: s.taskIds,
    });
    const missed = (s) => s.isOverdue(this.#today, this.#nowMinutes);
    const missedSessions = open.filter(missed).map(sessionView);
    const upcomingSessions = open
      .filter((s) => !missed(s) && s.date <= this.#horizonEnd)
      .map(sessionView);

    return { overdueTasks, upcomingTasks, missedSessions, upcomingSessions };
  }

  // "missed" is a subset of notStarted + inProgress: unfinished sessions already in the past.
  #sessionSummary() {
    const out = {
      total: this.#sessions.length, notStarted: 0, inProgress: 0, complete: 0,
      missed: 0, plannedMinutes: 0, completedMinutes: 0,
    };
    for (const s of this.#sessions) {
      out.plannedMinutes += s.durationMinutes;
      if (s.status === COMPLETE) {
        out.complete += 1;
        out.completedMinutes += s.durationMinutes;
        continue;
      }
      if (s.status === IN_PROGRESS) out.inProgress += 1;
      else out.notStarted += 1;
      if (s.isOverdue(this.#today, this.#nowMinutes)) out.missed += 1;
    }
    return out;
  }

  // Planned vs. completed study minutes for each week that has sessions.
  #timeline() {
    const weeks = new Map();
    for (const s of this.#sessions) {
      const weekStart = weekStartOf(s.date, this.#weekStartsOn);
      const week = weeks.get(weekStart) ?? { weekStart, plannedMinutes: 0, completedMinutes: 0 };
      week.plannedMinutes += s.durationMinutes;
      if (s.status === COMPLETE) week.completedMinutes += s.durationMinutes;
      weeks.set(weekStart, week);
    }
    return [...weeks.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  }
}