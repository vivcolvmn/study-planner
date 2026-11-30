import { AppError, fieldError, notFoundError } from '../middleware/errors.js';
import { availabilityRepository } from '../repositories/availabilityRepository.js';
import { planService } from './planService.js';

export class AvailabilityService {
  constructor(repo, plans) {
    this.repo = repo;
    this.plans = plans;
  }

  async listByPlan(userId, planId) {
    await this.plans.get(userId, planId);
    return this.repo.listByPlan(userId, planId);
  }

  async create(userId, planId, data) {
    await this.plans.get(userId, planId);
    const weekly = data.kind === 'weekly';
    const entry = {
      kind: data.kind,
      weekday: weekly ? data.weekday : null,
      onDate: weekly ? null : data.onDate,
      startTime: data.startTime,
      endTime: data.endTime,
      available: weekly ? true : data.available, // weekly windows are always study time
    };
    await this.#assertNoOverlap(planId, entry);
    const created = await this.repo.create(userId, planId, entry);
    if (!created) throw notFoundError('Plan');
    return created;
  }

  async update(userId, id, patch) {
    const existing = await this.repo.findOwned(userId, id);
    if (!existing) throw notFoundError('Availability window');

    if (existing.kind === 'weekly') {
      if (patch.onDate !== undefined) {
        throw fieldError('onDate', 'Weekly windows use a weekday, not a date.');
      }
      if (patch.available === false) {
        throw fieldError('available', 'Weekly windows are always study time. Use a date exception to block time.');
      }
    } else if (patch.weekday !== undefined) {
      throw fieldError('weekday', 'Date exceptions use a date, not a weekday.');
    }

    const merged = { ...existing, ...patch };
    if (merged.endTime <= merged.startTime) {
      throw fieldError('endTime', 'End time must be after the start time.');
    }
    await this.#assertNoOverlap(existing.planId, merged, id);

    const updated = await this.repo.update(userId, id, patch);
    if (!updated) throw notFoundError('Availability window');
    return updated;
  }

  async remove(userId, id) {
    if (!(await this.repo.remove(userId, id))) throw notFoundError('Availability window');
  }

  async #assertNoOverlap(planId, entry, excludeId = null) {
    const overlaps = await this.repo.hasOverlap({
      planId,
      kind: entry.kind,
      weekday: entry.weekday,
      onDate: entry.onDate,
      available: entry.available,
      startTime: entry.startTime,
      endTime: entry.endTime,
      excludeId,
    });
    if (overlaps) {
      throw new AppError(409, 'That overlaps another window on the same day.', [
        { field: 'startTime', message: 'Adjust the times or edit the existing window instead.' },
      ]);
    }
  }
}

export const availabilityService = new AvailabilityService(availabilityRepository, planService);