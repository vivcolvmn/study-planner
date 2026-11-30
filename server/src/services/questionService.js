import { AIError } from '../ai/AIProvider.js';
import { aiProvider } from '../ai/index.js';
import { buildQuestionRequest } from '../ai/questionPrompt.js';
import { aiQuestionEnvelopeSchema, aiQuestionSchema } from '../validation/questionSchemas.js';
import { fieldError, notFoundError } from '../middleware/errors.js';
import { questionRepository } from '../repositories/questionRepository.js';
import { scopeRepository } from '../repositories/scopeRepository.js';
import { subjectRepository } from '../repositories/subjectRepository.js';
import { taskRepository } from '../repositories/taskRepository.js';
import { resourceRepository } from '../repositories/resourceRepository.js';
import { generationRepository } from '../repositories/generationRepository.js';
import { feedbackRepository } from '../repositories/feedbackRepository.js';
import { planService } from './planService.js';
import { runModel } from './aiRunner.js';

const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export class QuestionService {
  constructor({ provider, questions, scope, subjects, tasks, resources, generations, feedback, plans }) {
    this.provider = provider;
    this.questions = questions;
    this.scope = scope;
    this.subjects = subjects;
    this.tasks = tasks;
    this.resources = resources;
    this.generations = generations;
    this.feedback = feedback;
    this.plans = plans;
  }

  async listByPlan(userId, planId, filters) {
    await this.plans.get(userId, planId); // 404 if not the learner's plan
    return this.questions.listByPlan(userId, planId, filters);
  }

  async create(userId, subjectId, data) {
    if (!(await this.scope.subject(userId, subjectId))) throw notFoundError('Subject');
    await this.#checkOutcome(subjectId, data.outcomeId);
    const rows = await this.questions.createMany(userId, subjectId, [{
      outcomeId: data.outcomeId, question: data.question, answer: data.answer,
      source: 'manual', reviewStatus: 'approved',
    }]);
    if (!rows) throw notFoundError('Subject');
    return rows[0];
  }

  async update(userId, id, patch) {
    const existing = await this.questions.findOwned(userId, id);
    if (!existing) throw notFoundError('Question');
    await this.#checkOutcome(existing.subjectId, patch.outcomeId);

    const next = { ...patch };
    const textChanged =
      (patch.question !== undefined && patch.question !== existing.question) ||
      (patch.answer !== undefined && patch.answer !== existing.answer);
    // Editing an AI question's text marks it "edited" unless the learner set a status themselves.
    if (patch.reviewStatus === undefined && textChanged && existing.source === 'ai') {
      next.reviewStatus = 'edited';
    }
    const updated = await this.questions.update(userId, id, next);
    if (!updated) throw notFoundError('Question');
    return updated;
  }

  async remove(userId, id) {
    if (!(await this.questions.remove(userId, id))) throw notFoundError('Question');
  }

  async generate(userId, subjectId, { outcomeId, count, difficulty }) {
    const scoped = await this.scope.subject(userId, subjectId);
    if (!scoped) throw notFoundError('Subject');
    const planId = scoped.planId;

    const [subjects, tasks, resources, existing, corrections] = await Promise.all([
      this.subjects.listByPlan(userId, planId),
      this.tasks.listByPlan(userId, planId, { subjectId, ...(outcomeId ? { outcomeId } : {}) }),
      this.resources.listByPlan(userId, planId, { subjectId }),
      this.questions.recentTexts(userId, subjectId),
      this.feedback.recentCorrections(userId, planId),
    ]);
    const subject = subjects.find((s) => s.id === subjectId);
    const outcome = outcomeId ? subject.outcomes.find((o) => o.id === outcomeId) : null;
    if (outcomeId && !outcome) throw fieldError('outcomeId', 'That outcome does not belong to this subject.');

    // The only data the AI sees. No names, emails or account details.
    const context = {
      kind: 'questions',
      count,
      difficulty,
      subject: { name: subject.name, description: subject.description },
      outcome: outcome ? { id: outcome.id, description: outcome.description } : null,
      outcomes: subject.outcomes.map((o) => ({ id: o.id, description: o.description })),
      relatedTasks: tasks.slice(0, 15).map((t) => t.title),
      resources: resources.slice(0, 15).map((r) => ({ type: r.type, title: r.title })),
      existingQuestions: existing.slice(0, 20).map((q) => q.slice(0, 160)),
      ...(corrections.length ? { learnerCorrections: corrections } : {}),
    };

    const { data, usage, durationMs } = await runModel({
      provider: this.provider, generations: this.generations, userId, planId, kind: 'questions',
      inputs: context, request: buildQuestionRequest(context), schema: aiQuestionEnvelopeSchema,
    });

    // Check each question: skip malformed ones and anything the learner already has.
    const seen = new Set(existing.map(normalize));
    const valid = [];
    let malformed = 0;
    let duplicates = 0;
    for (const raw of data.questions) {
      const parsed = aiQuestionSchema.safeParse(raw);
      if (!parsed.success) { malformed += 1; continue; }
      const key = normalize(parsed.data.question);
      if (seen.has(key)) { duplicates += 1; continue; }
      seen.add(key);
      const linked = outcome
        ? outcome.id
        : subject.outcomes.some((o) => o.id === parsed.data.outcomeId) ? parsed.data.outcomeId : null;
      valid.push({ ...parsed.data, outcomeId: linked });
      if (valid.length === count) break;
    }

    const generation = await this.generations.create(userId, planId, {
      kind: 'questions',
      provider: this.provider.name,
      model: this.provider.model,
      inputs: context,
      assumptions: [],
      output: { requested: count, produced: data.questions.length, saved: valid.length, malformed, duplicates, usage },
      status: valid.length ? 'success' : 'error',
      errorMessage: valid.length ? null : 'The AI produced no new usable questions.',
      reviewStatus: 'not_applicable',
      durationMs,
    });
    if (!valid.length) {
      throw new AIError('BAD_OUTPUT', 'The AI did not produce any new usable questions. Please try again.', { status: 502 });
    }

    const questions = await this.questions.createMany(
      userId,
      subjectId,
      valid.map((q) => ({ ...q, source: 'ai', reviewStatus: 'unreviewed', generationId: generation.id })),
    );
    return {
      questions,
      generation: {
        id: generation.id, provider: generation.provider, model: generation.model, createdAt: generation.createdAt,
      },
      skipped: { malformed, duplicates },
    };
  }

  async #checkOutcome(subjectId, outcomeId) {
    if (outcomeId && !(await this.scope.outcomeInSubject(outcomeId, subjectId))) {
      throw fieldError('outcomeId', 'That outcome does not belong to this subject.');
    }
  }
}

export const questionService = new QuestionService({
  provider: aiProvider,
  questions: questionRepository,
  scope: scopeRepository,
  subjects: subjectRepository,
  tasks: taskRepository,
  resources: resourceRepository,
  generations: generationRepository,
  feedback: feedbackRepository,
  plans: planService,
});