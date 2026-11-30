import { addDays, maxDate, minDate, toHHMM } from './dates.js';
import { Task } from './task.js';
import { subtractIntervals } from './availabilityCalendar.js';

const MAX_DAYS = 366;

// Places unfinished work into free time. Deterministic and independent of AI.
export class Scheduler {
  #maxSession;
  #minChunk;

  constructor({ maxSessionMinutes = 90, minChunkMinutes = 15 } = {}) {
    this.#maxSession = maxSessionMinutes;
    this.#minChunk = minChunkMinutes;
  }

  generate({ planStart, planEnd, today, nowMinutes = 0, tasks, calendar, keptSessions = [] }) {
    const from = maxDate(planStart, today);
    const horizonEnd = minDate(planEnd, addDays(from, MAX_DAYS - 1));
    const work = this.buildWork(Task.schedulable(tasks), keptSessions, from, planEnd);
    const conflicts = [];
    const blocks = [];

    // Free time per day = availability minus kept sessions (and time already past today).
    const occupied = new Map();
    for (const s of keptSessions) {
      if (s.date < from) continue;
      if (!occupied.has(s.date)) occupied.set(s.date, []);
      occupied.get(s.date).push({ start: s.startMinutes, end: s.endMinutes });
    }
    const cache = new Map();
    const freeOn = (date) => {
      if (!cache.has(date)) {
        const taken = [...(occupied.get(date) ?? [])];
        if (date === today && nowMinutes > 0) taken.push({ start: 0, end: nowMinutes });
        cache.set(date, subtractIntervals(calendar.windowsOn(date), taken));
      }
      return cache.get(date);
    };

    if (work.length && planEnd >= from && calendar.capacityBetween(from, horizonEnd) === 0) {
      conflicts.push({
        type: 'no_availability',
        message: `No study time is available between ${from} and ${horizonEnd}. Add weekly windows or date exceptions.`,
      });
    }

    for (const item of work) {
      const { task, deadline } = item;
      let need = item.remaining;
      const overdue = deadline < from;
      if (overdue) {
        conflicts.push({
          type: 'overdue', taskId: task.id, title: task.title, deadline,
          message: `"${task.title}" was due ${deadline}. It is scheduled at the first opening.`,
        });
      }
      const lastDay = minDate(overdue ? planEnd : deadline, horizonEnd);

      for (let day = from; day <= lastDay && need > 0; day = addDays(day, 1)) {
        for (const iv of freeOn(day)) {
          while (need > 0 && iv.end - iv.start >= Math.min(this.#minChunk, need)) {
            let take = Math.min(need, this.#maxSession, iv.end - iv.start);
            const rest = need - take;
            // Avoid leaving a tiny leftover (e.g. 100 min becomes 85 + 15, not 90 + 10).
            if (rest > 0 && rest < this.#minChunk) {
              const adjusted = take - (this.#minChunk - rest);
              if (adjusted >= this.#minChunk) take = adjusted;
            }
            blocks.push({ date: day, start: iv.start, minutes: take, taskId: task.id });
            iv.start += take;
            need -= take;
          }
        }
      }

      if (need > 0) {
        conflicts.push({
          type: 'shortfall', taskId: task.id, title: task.title, deadline,
          neededMinutes: item.remaining,
          scheduledMinutes: item.remaining - need,
          shortfallMinutes: need,
          message: `"${task.title}" is short by ${need} minutes before ${deadline}. Add study time, move the deadline, or shrink the task.`,
        });
      }
    }

    const sessions = this.#mergeBlocks(blocks);
    const totalNeeded = work.reduce((sum, w) => sum + w.remaining, 0);
    const totalScheduled = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);

    return {
      sessions,
      conflicts,
      assumptions: this.#assumptions(),
      summary: {
        taskCount: work.length,
        totalMinutesNeeded: totalNeeded,
        totalMinutesScheduled: totalScheduled,
        sessionCount: sessions.length,
        fullyScheduled: totalScheduled >= totalNeeded,
      },
    };
  }

  buildWork(tasks, keptSessions, from, planEnd) {
    // Minutes already covered by kept sessions. A session's minutes are split
    // evenly across its tasks. Missed (past, unfinished) sessions earn no credit.
    const credit = new Map();
    for (const s of keptSessions) {
      if (s.status !== 'complete' && s.date < from) continue;
      const share = s.durationMinutes / Math.max(1, s.taskIds.length);
      for (const id of s.taskIds) credit.set(id, (credit.get(id) ?? 0) + share);
    }
    return tasks
      .map((task) => ({
        task,
        remaining: Math.max(0, Math.ceil(task.remainingMinutes() - (credit.get(task.id) ?? 0))),
        deadline: task.effectiveDeadline() ?? planEnd,
        priority: task.priority,
      }))
      .filter((w) => w.remaining > 0)
      .sort((a, b) => a.deadline.localeCompare(b.deadline) || a.priority - b.priority || a.task.id - b.task.id);
  }

  // Back-to-back chunks on the same day become one session when they fit in the max length.
  #mergeBlocks(blocks) {
    blocks.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
    const sessions = [];
    for (const b of blocks) {
      const last = sessions.at(-1);
      const touches = last && last.date === b.date && last.startMinutes + last.durationMinutes === b.start;
      if (touches && last.durationMinutes + b.minutes <= this.#maxSession) {
        last.durationMinutes += b.minutes;
        const same = last.allocations.find((a) => a.taskId === b.taskId);
        if (same) same.minutes += b.minutes;
        else last.allocations.push({ taskId: b.taskId, minutes: b.minutes });
      } else {
        sessions.push({
          date: b.date, startMinutes: b.start, durationMinutes: b.minutes,
          allocations: [{ taskId: b.taskId, minutes: b.minutes }],
        });
      }
    }
    return sessions.map((s) => ({
      ...s, startTime: toHHMM(s.startMinutes), taskIds: s.allocations.map((a) => a.taskId),
    }));
  }

  #assumptions() {
    return [
      'Tasks are scheduled in deadline order; ties go to the higher-priority outcome.',
      'A task with no deadline uses its outcome\'s target date, or the plan end date.',
      `Sessions are at most ${this.#maxSession} minutes; larger tasks are split across sessions.`,
      `Chunks shorter than ${this.#minChunk} minutes are avoided where possible.`,
      'In-progress tasks count at their full estimate, because partial progress is not tracked.',
      'Locked, started, and completed sessions are kept. Their minutes are split evenly across their tasks.',
      'Time that has already passed today is not scheduled.',
      'Tasks with subtasks are scheduled through their subtasks, not as a whole.',
    ];
  }
}