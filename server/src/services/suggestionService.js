import { aiProvider } from '../ai/index.js';
import { buildSuggestionRequest } from '../ai/suggestionPrompt.js';
import { DomainError } from '../domain/errors.js';
import { Task } from '../domain/task.js';
import { Scheduler } from '../domain/scheduler.js';
import { ProgressTracker } from '../domain/progressTracker.js';
import { SuggestionValidator, suggestionKey } from '../domain/suggestionValidator.js';
import { freeWindowsByDay, describeFreeWindows } from '../domain/freeTime.js';
import { AppError, fieldError, notFoundError } from '../middleware/errors.js';
import { aiSuggestionEnvelopeSchema, aiSuggestionSchema, parsePayload } from '../validation/suggestionSchemas.js';
import { suggestionRepository } from '../repositories/suggestionRepository.js';
import { generationRepository } from '../repositories/generationRepository.js';
import { feedbackRepository } from '../repositories/feedbackRepository.js';
import { loadPlanContext } from './planContext.js';
import { planService } from './planService.js';
import { sessionService } from './sessionService.js';
import { runModel } from './aiRunner.js';

export class SuggestionService {
  #scheduler = new Scheduler();

  constructor({ provider, suggestions, generations, feedback, plans, sessions }) {
    this.provider = provider;
    this.suggestions = suggestions;
    this.generations = generations;
    this.feedback = feedback;
    this.plans = plans;
    this.sessions = sessions;
  }

  async listByPlan(userId, planId, filters) {
    await this.plans.get(userId, planId); // 404 if not the learner's plan
    return this.suggestions.listByPlan(userId, planId, filters);
  }

  async generate(userId, planId, { today, nowMinutes, guidance } = {}) {
    const ctx = await loadPlanContext(userId, planId, { today, nowMinutes });
    if (!ctx.tasks.length) {
      throw new DomainError('Add some tasks first, then ask for suggestions.', 'NOTHING_TO_ADVISE');
    }

    const [existing, corrections] = await Promise.all([
      this.suggestions.listForDedupe(userId, planId),
      this.feedback.recentCorrections(userId, planId),
    ]);
    // Every existing session occupies time here, because accepted reviews must not overlap any of them.
    const freeByDay = freeWindowsByDay({
      calendar: ctx.calendar, keptSessions: ctx.allSessions,
      from: ctx.from, to: ctx.horizonEnd, today: ctx.today, nowMinutes: ctx.nowMinutes,
    });
    const context = this.#buildContext(ctx, freeByDay, existing, corrections);
    const inputs = { ...context, guidance: guidance ?? null };

    const { data, usage, durationMs } = await runModel({
      provider: this.provider, generations: this.generations, userId, planId, kind: 'suggestions',
      inputs, request: buildSuggestionRequest(context, guidance), schema: aiSuggestionEnvelopeSchema,
    });

    // Shape-check each suggestion and its payload, so one bad item does not spoil the rest.
    const proposed = [];
    const malformed = [];
    data.suggestions.forEach((raw, index) => {
      const item = aiSuggestionSchema.safeParse(raw);
      if (!item.success) {
        const issue = item.error.issues[0];
        malformed.push({ index, reason: `Malformed suggestion (${issue.path.join('.') || 'value'}: ${issue.message}).`, suggestion: raw });
        return;
      }
      const payload = parsePayload(item.data.kind, item.data.payload);
      if (!payload.success) {
        const issue = payload.error.issues[0];
        malformed.push({ index, reason: `Malformed ${item.data.kind} settings (${issue.path.join('.') || 'value'}: ${issue.message}).`, suggestion: raw });
        return;
      }
      proposed.push({ index, ...item.data, payload: payload.data });
    });

    const validator = new SuggestionValidator({
      tasks: ctx.tasks,
      outcomes: ctx.subjects.flatMap((s) => s.outcomes),
      freeByDay, from: ctx.from, to: ctx.horizonEnd,
      existingKeys: new Set(existing.map((e) => suggestionKey(e.kind, e.payload, e.title))),
    });
    const { accepted, rejected, duplicates } = validator.validate(proposed);
    const allRejected = [...malformed, ...rejected].sort((a, b) => a.index - b.index);

    const generation = await this.generations.create(userId, planId, {
      kind: 'suggestions',
      provider: this.provider.name,
      model: this.provider.model,
      inputs,
      assumptions: data.assumptions,
      output: {
        proposed: data.suggestions.length,
        saved: accepted.length,
        duplicates,
        rejected: allRejected,
        warnings: accepted.flatMap((s) => s.warnings.map((w) => ({ ...w, suggestion: s.title }))),
        usage,
      },
      status: 'success',
      reviewStatus: 'not_applicable',
      durationMs,
    });
    if (!generation) throw notFoundError('Plan');

    const saved = await this.suggestions.createMany(userId, planId, generation.id, accepted);
    if (!saved) throw notFoundError('Plan');

    return {
      suggestions: saved,
      generation: { id: generation.id, provider: generation.provider, model: generation.model, createdAt: generation.createdAt },
      skipped: { malformed: malformed.length, rejected: rejected.length, duplicates },
      message: saved.length
        ? null
        : 'No new suggestions right now. Your plan looks on track, or the ideas were repeats. Try again after your plan changes.',
    };
  }

  async resolve(userId, id, { action, changes }) {
    const existing = await this.suggestions.findOwned(userId, id);
    if (!existing) throw notFoundError('Suggestion');
    if (existing.status !== 'pending') {
      throw new DomainError(`This suggestion was already ${existing.status}.`, 'ALREADY_RESOLVED');
    }

    if (action === 'dismiss') {
      const suggestion = await this.suggestions.resolve(userId, id, {
        status: 'dismissed', title: existing.title, payload: existing.payload,
      });
      if (!suggestion) throw notFoundError('Suggestion');
      return { suggestion, applied: null, warnings: [] };
    }

    // Accept as proposed, or adapt: the learner's changes are merged in, then checked like any payload.
    let title = existing.title;
    let payload = existing.payload;
    if (action === 'adapt') {
      title = changes.title ?? title;
      if (changes.payload !== undefined) {
        if (existing.kind === 'other') throw fieldError('changes.payload', 'This suggestion has no settings to change.');
        payload = { ...existing.payload, ...changes.payload };
      }
    }
    const checked = parsePayload(existing.kind, payload);
    if (!checked.success) {
      throw new AppError(400, 'Please fix the highlighted fields.', checked.error.issues.map((i) => ({
        field: `changes.payload.${i.path.join('.')}`.replace(/\.$/, ''),
        message: i.message,
      })));
    }
    payload = checked.data;

    let result = { applied: null, warnings: [] };
    const suggestion = await this.suggestions.resolve(
      userId, id,
      { status: action === 'adapt' ? 'adapted' : 'accepted', title, payload },
      async (db) => { result = await this.#apply(db, userId, existing, payload); },
    );
    if (!suggestion) throw notFoundError('Suggestion');
    return { suggestion, ...result };
  }

  // Does what the suggestion says. Runs inside the resolve transaction where it can.
  async #apply(db, userId, suggestion, payload) {
    switch (suggestion.kind) {
      case 'break_down': {
        const task = await this.suggestions.taskForBreakDown(db, userId, payload.taskId);
        if (!task || task.planId !== suggestion.planId) throw fieldError('taskId', 'That task is not part of this plan.');
        if (task.parentTaskId !== null) throw fieldError('taskId', 'That task is already a subtask.');
        if (task.status === 'complete') throw fieldError('taskId', 'That task is already complete.');
        if (task.hasSubtasks) throw fieldError('taskId', 'That task already has subtasks.');
        const created = await this.suggestions.createSubtasks(db, task, payload.subtasks);
        const total = created.reduce((n, t) => n + t.estimatedMinutes, 0);
        const warnings = Math.abs(total - task.estimatedMinutes) > task.estimatedMinutes * 0.25
          ? [{ type: 'estimate_mismatch', message: `The steps add up to ${total} minutes, but the task was estimated at ${task.estimatedMinutes}. Schedules now use the steps.` }]
          : [];
        return { applied: { type: 'subtasks_created', parentTaskId: task.id, tasks: created }, warnings };
      }
      case 'prioritize': {
        const outcome = await this.suggestions.setOutcomePriority(db, userId, suggestion.planId, payload.outcomeId, payload.priority);
        if (!outcome) throw fieldError('outcomeId', 'That outcome is not part of this plan.');
        return { applied: { type: 'priority_changed', outcome }, warnings: [] };
      }
      case 'review': {
        // A review the learner accepts is their own session, so it is kept like any manual one.
        const { session, warnings } = await this.sessions.create(userId, suggestion.planId, {
          date: payload.date, startTime: payload.startTime, durationMinutes: payload.durationMinutes,
          taskIds: payload.taskIds, notes: payload.focus,
        });
        return { applied: { type: 'session_created', session }, warnings };
      }
      default:
        return { applied: null, warnings: [] }; // focus_interval and other: nothing to change
    }
  }

  // The only data the AI sees. No names, emails or account details.
  #buildContext(ctx, freeByDay, existing, corrections) {
    const leaves = Task.leaves(ctx.tasks);
    const open = Task.schedulable(ctx.tasks);
    const work = this.#scheduler.buildWork(open, ctx.allSessions, ctx.from, ctx.plan.endDate);
    const report = new ProgressTracker({
      tasks: ctx.tasks, sessions: ctx.allSessions, subjects: ctx.subjects,
      today: ctx.today, nowMinutes: ctx.nowMinutes,
    }).report();
    const remainingById = new Map(work.map((w) => [w.task.id, w.remaining]));

    return {
      kind: 'suggestions',
      today: ctx.today,
      plan: { title: ctx.plan.title, startDate: ctx.plan.startDate, endDate: ctx.plan.endDate },
      workload: {
        unscheduledMinutes: work.reduce((n, w) => n + w.remaining, 0),
        scheduledMinutes: ctx.allSessions
          .filter((s) => s.status !== 'complete' && s.date >= ctx.from)
          .reduce((n, s) => n + s.durationMinutes, 0),
        freeMinutes: [...freeByDay.values()].flat().reduce((n, w) => n + (w.end - w.start), 0),
      },
      progress: {
        percentComplete: report.overall.percentComplete,
        overdueTasks: report.attention.overdueTasks.slice(0, 8)
          .map((t) => ({ id: t.id, title: t.title, daysOverdue: t.daysOverdue, estimatedMinutes: t.estimatedMinutes })),
        upcomingTasks: report.attention.upcomingTasks.slice(0, 8)
          .map((t) => ({ id: t.id, title: t.title, daysUntilDue: t.daysUntilDue, estimatedMinutes: t.estimatedMinutes })),
        missedSessions: report.sessions.missed,
        outcomes: report.subjects.flatMap((s) => s.outcomes.map((o) => ({
          id: o.id, description: o.description, priority: o.priority, targetDate: o.targetDate,
          percentComplete: o.percentComplete, overdue: o.overdue,
        }))),
      },
      tasks: open.map((t) => ({
        id: t.id,
        subjectId: t.subjectId,
        outcomeId: t.outcomeId,
        title: t.title,
        estimatedMinutes: t.estimatedMinutes,
        remainingUnscheduledMinutes: remainingById.get(t.id) ?? 0,
        deadline: t.effectiveDeadline(),
        status: t.status,
        canBreakDown: t.parentTaskId === null && t.estimatedMinutes >= 45,
      })),
      recentlyCompleted: leaves.filter((t) => t.status === 'complete').slice(-10)
        .map((t) => ({ id: t.id, subjectId: t.subjectId, title: t.title })),
      freeWindows: describeFreeWindows(freeByDay).slice(0, 30),
      existingSuggestions: existing.slice(0, 15).map((e) => ({ kind: e.kind, title: e.title, status: e.status })),
      ...(corrections.length ? { learnerCorrections: corrections } : {}),
    };
  }
}

export const suggestionService = new SuggestionService({
  provider: aiProvider,
  suggestions: suggestionRepository,
  generations: generationRepository,
  feedback: feedbackRepository,
  plans: planService,
  sessions: sessionService,
});