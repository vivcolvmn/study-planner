import { AppError, notFoundError } from '../middleware/errors.js';
import { planRepository } from '../repositories/planRepository.js';

export class PlanService {
  constructor(plans) {
    this.plans = plans;
  }

  list(userId) {
    return this.plans.listByUser(userId);
  }

  create(userId, data) {
    return this.plans.create(userId, data);
  }

  async get(userId, id) {
    const plan = await this.plans.findById(userId, id);
    if (!plan) throw notFoundError('Plan');
    return plan;
  }

  async update(userId, id, patch) {
    const existing = await this.get(userId, id);
    const start = patch.startDate ?? existing.startDate;
    const end = patch.endDate ?? existing.endDate;
    if (end < start) {
      throw new AppError(400, 'Please fix the highlighted fields.', [
        { field: 'endDate', message: 'End date must be on or after the start date.' },
      ]);
    }
    const updated = await this.plans.update(userId, id, patch);
    if (!updated) throw notFoundError('Plan');
    return updated;
  }

  async remove(userId, id) {
    if (!(await this.plans.remove(userId, id))) throw notFoundError('Plan');
  }
}

export const planService = new PlanService(planRepository);