import { notFoundError } from '../middleware/errors.js';
import { feedbackRepository } from '../repositories/feedbackRepository.js';
import { planService } from './planService.js';

const LABELS = { generation: 'Proposal', suggestion: 'Suggestion', question: 'Question' };

export class FeedbackService {
  constructor(feedback, plans) {
    this.feedback = feedback;
    this.plans = plans;
  }

  async submit(userId, type, targetId, data) {
    const saved = await this.feedback.upsert(userId, type, targetId, data);
    if (!saved) throw notFoundError(LABELS[type]);
    return saved;
  }

  async listByPlan(userId, planId) {
    await this.plans.get(userId, planId);
    return this.feedback.listByPlan(userId, planId);
  }
}

export const feedbackService = new FeedbackService(feedbackRepository, planService);