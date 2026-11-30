import { notFoundError } from '../middleware/errors.js';
import { outcomeRepository } from '../repositories/outcomeRepository.js';

export class OutcomeService {
  constructor(outcomes) {
    this.outcomes = outcomes;
  }

  async create(userId, subjectId, data) {
    const outcome = await this.outcomes.create(userId, subjectId, data);
    if (!outcome) throw notFoundError('Subject');
    return outcome;
  }

  async update(userId, id, patch) {
    const outcome = await this.outcomes.update(userId, id, patch);
    if (!outcome) throw notFoundError('Outcome');
    return outcome;
  }

  async remove(userId, id) {
    if (!(await this.outcomes.remove(userId, id))) throw notFoundError('Outcome');
  }
}

export const outcomeService = new OutcomeService(outcomeRepository);