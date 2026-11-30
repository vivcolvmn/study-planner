import { AppError, fieldError, notFoundError } from '../middleware/errors.js';
import { DomainError } from '../domain/errors.js';
import { StudySession } from '../domain/studySession.js';
import { Task } from '../domain/task.js';
import { AvailabilityCalendar } from '../domain/availabilityCalendar.js';
import { Scheduler } from '../domain/scheduler.js';
import { toMinutes, toHHMM } from '../domain/dates.js';
import { sessionRepository } from '../repositories/sessionRepository.js';
import { availabilityRepository } from '../repositories/availabilityRepository.js';
import { planningRepository } from '../repositories/planningRepository.js';
import { scopeRepository } from '../repositories/scopeRepository.js';
import { planService } from './planService.js';
import { toDomainSession as toDomain } from './sessionMapper.js';

export class SessionService {
  #scheduler = new Scheduler();

  constructor(sessions, availability, planning, scope, plans) {
    this.sessions = sessions;
    this.availability = availability;
    this.planning = planning;
    this.scope = scope;
    this.plans = plans;
  }

  async listByPlan(userId, planId, filters) {
    await this.plans.get(userId, planId); // 404 if not the learner's plan
    return this.sessions.listByPlan(userId, planId, filters);
  }

  async create(userId, planId, data) {
    const plan = await this.plans.get(userId, planId);
    const session = new StudySession({
      date: data.date,
      startMinutes: toMinutes(data.startTime),
      durationMinutes: data.durationMinutes,
      source: 'manual',
      locked: true,
      taskIds: data.taskIds,
    });
    await this.#assertTasksInPlan(planId, data.taskIds);
    await this.#assertNoOverlap(userId, planId, session);

    const created = await this.sessions.create(
      userId,
      planId,
      {
        date: session.date,
        startTime: toHHMM(session.startMinutes),
        durationMinutes: session.durationMinutes,
        status: session.status,
        source: session.source,
        locked: session.locked,
        notes: data.notes ?? null,
      },
      data.taskIds,
    );
    if (!created) throw notFoundError('Plan');
    return { session: created, warnings: await this.#warnings(userId, plan, toDomain(created)) };
  }

  async update(userId, id, patch) {
    const row = await this.sessions.findOwned(userId, id);
    if (!row) throw notFoundError('Session');
    if (patch.locked === false && row.source === 'manual') {
      throw new DomainError(
        'Sessions you created yourself are always kept. Delete the session if you no longer need it.',
        'MANUAL_ALWAYS_KEPT',
      );
    }

    const session = toDomain(row);
    const reopening =
      session.status === 'complete' && patch.status !== undefined && patch.status !== 'complete';
    const repositioned = patch.date !== undefined || patch.startTime !== undefined;
    const resized = patch.durationMinutes !== undefined;

    if (reopening) session.transitionTo(patch.status); // must reopen before editing
    if (repositioned) {
      session.moveTo({
        date: patch.date ?? session.date,
        startMinutes: patch.startTime !== undefined ? toMinutes(patch.startTime) : session.startMinutes,
      });
    }
    if (resized) session.resize(patch.durationMinutes);
    if (patch.status !== undefined && !reopening) session.transitionTo(patch.status);
    if (patch.locked === true) session.lock();
    if (patch.locked === false) session.unlock(); // an explicit request beats the auto-lock

    if (patch.taskIds) await this.#assertTasksInPlan(row.planId, patch.taskIds);
    if (repositioned || resized) await this.#assertNoOverlap(userId, row.planId, session, id);

    const updated = await this.sessions.update(
      userId,
      id,
      {
        date: session.date,
        startTime: toHHMM(session.startMinutes),
        durationMinutes: session.durationMinutes,
        status: session.status,
        locked: session.locked,
        notes: patch.notes !== undefined ? patch.notes : row.notes,
      },
      patch.taskIds,
    );
    if (!updated) throw notFoundError('Session');

    const needsWarnings = repositioned || resized || patch.taskIds !== undefined;
    const warnings = needsWarnings
      ? await this.#warnings(userId, await this.plans.get(userId, row.planId), toDomain(updated))
      : [];
    return { session: updated, warnings };
  }

  async remove(userId, id) {
    if (!(await this.sessions.remove(userId, id))) throw notFoundError('Session');
  }

  // Shows what generating would do, without saving anything.
  async previewSchedule(userId, planId, clock) {
    const { result, today, all } = await this.#propose(userId, planId, clock);
    return {
      proposed: result.sessions,
      conflicts: result.conflicts,
      assumptions: this.#assumptions(result),
      summary: result.summary,
      keptCount: all.filter((s) => s.isKept()).length,
      wouldReplaceCount: all.filter((s) => !s.isKept() && s.date >= today).length,
    };
  }

  async applySchedule(userId, planId, clock) {
    const { result, today } = await this.#propose(userId, planId, clock);
    const counts = await this.sessions.replaceUnkept(userId, planId, today, result.sessions);
    if (!counts) throw notFoundError('Plan');
    return {
      sessions: await this.sessions.listByPlan(userId, planId),
      conflicts: result.conflicts,
      assumptions: this.#assumptions(result),
      summary: result.summary,
      removedCount: counts.removedCount,
      createdCount: counts.createdCount,
    };
  }

  async #propose(userId, planId, clock = {}) {
    const plan = await this.plans.get(userId, planId);
    if (plan.status === 'archived') {
      throw new DomainError('Archived plans cannot be scheduled. Set the plan to active first.', 'PLAN_ARCHIVED');
    }
    const today = clock.today ?? new Date().toISOString().slice(0, 10);
    const nowMinutes = clock.nowMinutes ?? 0;

    const [taskRows, availabilityRows, sessionRows] = await Promise.all([
      this.planning.tasksForPlan(userId, planId),
      this.availability.listByPlan(userId, planId),
      this.sessions.listByPlan(userId, planId),
    ]);
    const all = sessionRows.map(toDomain);
    // Kept sessions block time and earn credit, except ones already missed.
    const kept = all.filter((s) => s.isKept() && !s.isOverdue(today, nowMinutes));

    const result = this.#scheduler.generate({
      planStart: plan.startDate,
      planEnd: plan.endDate,
      today,
      nowMinutes,
      tasks: taskRows.map((r) => new Task(r)),
      calendar: new AvailabilityCalendar(availabilityRows),
      keptSessions: kept,
    });
    return { result, today, all };
  }

  #assumptions(result) {
    return [
      ...result.assumptions,
      "Subtasks inherit their parent task's deadline and outcome priority when they have none of their own.",
      'Unstarted sessions from before today are left in place and treated as missed.',
    ];
  }

  async #assertTasksInPlan(planId, taskIds) {
    if (!taskIds.length) return;
    const found = await this.scope.countTasksInPlan(taskIds, planId);
    if (found !== taskIds.length) {
      throw fieldError('taskIds', 'One or more tasks are not part of this plan.');
    }
  }

  async #assertNoOverlap(userId, planId, session, excludeId = null) {
    const sameDay = await this.sessions.listByPlan(userId, planId, { from: session.date, to: session.date });
    const clash = sameDay
      .filter((r) => r.id !== excludeId)
      .map(toDomain)
      .find((other) => other.overlaps(session));
    if (clash) {
      throw new AppError(409, `That overlaps another session starting at ${toHHMM(clash.startMinutes)}.`, [
        { field: 'startTime', message: 'Pick a time that does not overlap another session.' },
      ]);
    }
  }

  // Things worth knowing about a placement, none of which block the learner.
  async #warnings(userId, plan, session) {
    const [availabilityRows, taskRows] = await Promise.all([
      this.availability.listByPlan(userId, plan.id),
      this.planning.tasksForPlan(userId, plan.id),
    ]);
    const calendar = new AvailabilityCalendar(availabilityRows);
    const warnings = [];

    if (session.date < plan.startDate || session.date > plan.endDate) {
      warnings.push({
        type: 'outside_plan_dates',
        message: `This session is outside the plan dates (${plan.startDate} to ${plan.endDate}).`,
      });
    }
    const fits = calendar
      .windowsOn(session.date)
      .some((w) => w.start <= session.startMinutes && w.end >= session.endMinutes);
    if (!fits) {
      warnings.push({
        type: 'outside_availability',
        message: 'This session is outside your available study time.',
      });
    }
    const byId = new Map(taskRows.map((r) => [r.id, new Task(r)]));
    for (const taskId of session.taskIds) {
      const task = byId.get(taskId);
      const due = task?.effectiveDeadline();
      if (task && task.status !== 'complete' && due && due < session.date) {
        warnings.push({
          type: 'after_deadline',
          taskId,
          message: `"${task.title}" is due ${due}, before this session.`,
        });
      }
    }
    return warnings;
  }
}

export const sessionService = new SessionService(
  sessionRepository,
  availabilityRepository,
  planningRepository,
  scopeRepository,
  planService,
);