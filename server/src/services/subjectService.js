import { notFoundError } from '../middleware/errors.js';
import { subjectRepository } from '../repositories/subjectRepository.js';
import { planService } from './planService.js';

export class SubjectService {
  constructor(subjects, plans) {
    this.subjects = subjects;
    this.plans = plans;
  }

  async listByPlan(userId, planId) {
    await this.plans.get(userId, planId); // 404 if not the learner's plan
    return this.subjects.listByPlan(userId, planId);
  }

  async create(userId, planId, data) {
    const subject = await this.subjects.create(userId, planId, data);
    if (!subject) throw notFoundError('Plan');
    return subject;
  }

  async update(userId, id, patch) {
    const subject = await this.subjects.update(userId, id, patch);
    if (!subject) throw notFoundError('Subject');
    return subject;
  }

  async remove(userId, id) {
    if (!(await this.subjects.remove(userId, id))) throw notFoundError('Subject');
  }
}

export const subjectService = new SubjectService(subjectRepository, planService);