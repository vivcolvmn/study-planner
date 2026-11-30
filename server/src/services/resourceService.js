import { fieldError, notFoundError } from '../middleware/errors.js';
import { resourceRepository } from '../repositories/resourceRepository.js';
import { scopeRepository } from '../repositories/scopeRepository.js';
import { planService } from './planService.js';

export class ResourceService {
  constructor(resources, scope, plans) {
    this.resources = resources;
    this.scope = scope;
    this.plans = plans;
  }

  async listByPlan(userId, planId, filters) {
    await this.plans.get(userId, planId);
    return this.resources.listByPlan(userId, planId, filters);
  }

  async create(userId, subjectId, data) {
    const subject = await this.scope.subject(userId, subjectId);
    if (!subject) throw notFoundError('Subject');
    await this.#checkOutcome(subjectId, data.outcomeId);
    const resource = await this.resources.create(userId, subjectId, data);
    if (!resource) throw notFoundError('Subject');
    return resource;
  }

  async update(userId, id, patch) {
    const existing = await this.resources.findOwned(userId, id);
    if (!existing) throw notFoundError('Resource');
    await this.#checkOutcome(existing.subjectId, patch.outcomeId);
    const resource = await this.resources.update(userId, id, patch);
    if (!resource) throw notFoundError('Resource');
    return resource;
  }

  async remove(userId, id) {
    if (!(await this.resources.remove(userId, id))) throw notFoundError('Resource');
  }

  async #checkOutcome(subjectId, outcomeId) {
    if (outcomeId && !(await this.scope.outcomeInSubject(outcomeId, subjectId))) {
      throw fieldError('outcomeId', 'That outcome does not belong to this subject.');
    }
  }
}

export const resourceService = new ResourceService(resourceRepository, scopeRepository, planService);