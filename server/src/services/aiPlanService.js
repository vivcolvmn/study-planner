import { createHash } from 'node:crypto';
import { aiProvider } from '../ai/index.js';
import { buildPlanRequest } from '../ai/planPrompt.js';
import { aiPlanEnvelopeSchema, aiSessionSchema } from '../validation/aiSchemas.js';
import { DomainError } from '../domain/errors.js';
import { Task } from '../domain/task.js';
import { Resource } from '../domain/resources.js';
import { Scheduler } from '../domain/scheduler.js';
import { ProposalBuilder } from '../domain/proposalBuilder.js';
import { freeWindowsByDay, describeFreeWindows } from '../domain/freeTime.js';
import { toHHMM } from '../domain/dates.js';
import { notFoundError } from '../middleware/errors.js';
import { generationRepository } from '../repositories/generationRepository.js';
import { sessionRepository } from '../repositories/sessionRepository.js';
import { feedbackRepository } from '../repositories/feedbackRepository.js';
import { loadPlanContext } from './planContext.js';
import { planService } from './planService.js';
import { runModel } from './aiRunner.js';

// A fingerprint of everything a proposal depends on. If it changes before the learner
// accepts, the proposal is stale and must be regenerated.
function fingerprint(ctx) {
  const material = {
    plan: [ctx.plan.startDate, ctx.plan.endDate],
    tasks: ctx.taskRows.map((t) => [t.id, t.status, t.estimatedMinutes, t.deadline, t.outcomeId]),
    resources: ctx.resourceRows.map((r) => r.id),
    availability: ctx.availabilityRows.map((a) => [a.id, a.kind, a.weekday, a.onDate, a.startTime, a.endTime, a.available]),
    kept: ctx.keptSessions.map((s) => [s.id, s.date, s.startMinutes, s.durationMinutes, s.status, s.taskIds]),
  };
  return createHash('sha256').update(JSON.stringify(material)).digest('hex');
}

export class AIPlanService {
  #scheduler = new Scheduler();
  #builder = new ProposalBuilder(this.#scheduler);

  constructor(provider, generations, sessions, plans, feedback) {
    this.provider = provider;
    this.generations = generations;
    this.sessions = sessions;
    this.plans = plans;
    this.feedback = feedback;
  }

  status() {
    return { provider: this.provider.name, model: this.provider.model, configured: this.provider.isConfigured() };
  }

  async listForPlan(userId, planId) {
    await this.plans.get(userId, planId);
    return this.generations.listByPlan(userId, planId);
  }

  async get(userId, id) {
    const generation = await this.generations.findOwned(userId, id);
    if (!generation) throw notFoundError('Proposal');
    return generation;
  }

  async generatePlan(userId, planId, { today, nowMinutes, guidance } = {}) {
    const ctx = await loadPlanContext(userId, planId, { today, nowMinutes });
    const { plan } = ctx;
    if (ctx.from > plan.endDate) {
      throw new DomainError('This plan has already ended. Extend its end date first.', 'PLAN_ENDED');
    }

    const work = this.#scheduler.buildWork(Task.schedulable(ctx.tasks), ctx.keptSessions, ctx.from, plan.endDate);
    if (!work.length) {
      throw new DomainError('There are no unfinished tasks to plan. Add a task or reopen one first.', 'NOTHING_TO_PLAN');
    }
    const freeByDay = freeWindowsByDay({
      calendar: ctx.calendar, keptSessions: ctx.keptSessions,
      from: ctx.from, to: ctx.horizonEnd, today: ctx.today, nowMinutes: ctx.nowMinutes,
    });
    if (!freeByDay.size) {
      throw new DomainError('No free study time is available. Add weekly availability or a date exception first.', 'NO_AVAILABILITY');
    }

    const corrections = await this.feedback.recentCorrections(userId, planId);
    const context = this.#buildContext(ctx, work, freeByDay, corrections);
    const inputs = { ...context, guidance: guidance ?? null };

    const { data: envelope, usage, durationMs } = await runModel({
      provider: this.provider, generations: this.generations, userId, planId, kind: 'plan',
      inputs, request: buildPlanRequest(context, guidance), schema: aiPlanEnvelopeSchema,
    });

    const proposed = [];
    const malformed = [];
    envelope.sessions.forEach((raw, index) => {
      const parsed = aiSessionSchema.safeParse(raw);
      if (parsed.success) {
        proposed.push({ index, ...parsed.data });
      } else {
        const issue = parsed.error.issues[0];
        malformed.push({ index, reason: `Malformed session (${issue.path.join('.') || 'value'}: ${issue.message}).`, session: raw });
      }
    });

    const built = this.#builder.build({
      plan, today: ctx.today, nowMinutes: ctx.nowMinutes, from: ctx.from, to: ctx.horizonEnd,
      tasks: ctx.tasks, calendar: ctx.calendar, keptSessions: ctx.keptSessions, freeByDay,
      resourceIds: new Set(ctx.resourceRows.map((r) => r.id)), proposed, malformed,
    });

    const generation = await this.generations.create(userId, planId, {
      kind: 'plan',
      provider: this.provider.name,
      model: this.provider.model,
      inputs,
      assumptions: envelope.assumptions,
      output: { ...built, risks: envelope.risks, usage, basis: fingerprint(ctx) },
      status: 'success',
      reviewStatus: 'pending',
      durationMs,
    });
    if (!generation) throw notFoundError('Plan');
    return generation;
  }

  async acceptPlan(userId, id, clock = {}) {
    const generation = await this.get(userId, id);
    this.#assertReviewable(generation);

    const ctx = await loadPlanContext(userId, generation.planId, clock);
    const stale = new DomainError(
      'Your plan has changed since this proposal was made. Generate a new proposal.',
      'PROPOSAL_STALE',
    );
    if (fingerprint(ctx) !== generation.output.basis) throw stale;
    if (generation.output.sessions.some((s) => s.date < ctx.today)) throw stale;

    const items = generation.output.sessions.map((s) => ({
      date: s.date,
      startTime: s.startTime,
      durationMinutes: s.durationMinutes,
      taskIds: s.taskIds,
      resourceIds: s.resourceIds,
      source: s.source,
      notes: s.focus,
    }));
    const counts = await this.sessions.replaceUnkept(userId, generation.planId, ctx.today, items, {
      generationId: generation.id,
    });
    if (!counts) throw notFoundError('Plan');

    return {
      generation: await this.generations.findOwned(userId, id),
      sessions: await this.sessions.listByPlan(userId, generation.planId),
      ...counts,
    };
  }

  async rejectPlan(userId, id) {
    const generation = await this.get(userId, id);
    this.#assertReviewable(generation);
    if (!(await this.generations.markRejected(userId, id))) {
      throw new DomainError('This proposal was already reviewed.', 'ALREADY_REVIEWED');
    }
    return this.generations.findOwned(userId, id);
  }

  #assertReviewable(generation) {
    if (generation.kind !== 'plan' || generation.status !== 'success') {
      throw new DomainError('Only successful plan proposals can be reviewed.', 'NOT_REVIEWABLE');
    }
    if (generation.reviewStatus !== 'pending') {
      throw new DomainError(`This proposal was already ${generation.reviewStatus}.`, 'ALREADY_REVIEWED');
    }
  }

  // The only data the AI sees. No names, emails or account details.
  #buildContext(ctx, work, freeByDay, corrections) {
    const resourceIdsByTask = new Map(ctx.taskRows.map((t) => [t.id, t.resourceIds]));
    return {
      today: ctx.today,
      plan: { title: ctx.plan.title, startDate: ctx.plan.startDate, endDate: ctx.plan.endDate },
      limits: { maxSessionMinutes: 90 },
      subjects: ctx.subjects.map((s) => ({
        id: s.id,
        name: s.name,
        outcomes: s.outcomes.map((o) => ({
          id: o.id, description: o.description, priority: o.priority, targetDate: o.targetDate,
        })),
      })),
      tasks: work.map((w) => ({
        id: w.task.id,
        subjectId: w.task.subjectId,
        outcomeId: w.task.outcomeId,
        title: w.task.title,
        remainingMinutes: w.remaining,
        deadline: w.deadline,
        priority: w.priority,
        resourceIds: resourceIdsByTask.get(w.task.id) ?? [],
      })),
      resources: ctx.resourceRows.slice(0, 60).map((row) => {
        const resource = Resource.fromRow(row);
        return {
          id: resource.id, subjectId: resource.subjectId, outcomeId: resource.outcomeId,
          type: resource.type, title: resource.title, estimatedMinutes: resource.estimateMinutes(),
        };
      }),
      freeWindows: describeFreeWindows(freeByDay),
      existingSessions: ctx.keptSessions
        .filter((s) => s.date >= ctx.from)
        .map((s) => ({
          date: s.date, startTime: toHHMM(s.startMinutes), durationMinutes: s.durationMinutes, taskIds: s.taskIds,
        })),
      ...(corrections.length ? { learnerCorrections: corrections } : {}),
    };
  }
}

export const aiPlanService = new AIPlanService(
  aiProvider, generationRepository, sessionRepository, planService, feedbackRepository,
);