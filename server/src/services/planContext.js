import { DomainError } from '../domain/errors.js';
import { Task } from '../domain/task.js';
import { AvailabilityCalendar } from '../domain/availabilityCalendar.js';
import { addDays, maxDate, minDate } from '../domain/dates.js';
import { planningRepository } from '../repositories/planningRepository.js';
import { availabilityRepository } from '../repositories/availabilityRepository.js';
import { sessionRepository } from '../repositories/sessionRepository.js';
import { resourceRepository } from '../repositories/resourceRepository.js';
import { subjectRepository } from '../repositories/subjectRepository.js';
import { toDomainSession } from './sessionMapper.js';
import { planService } from './planService.js';

// Everything the planning code needs about one plan, loaded once.
export async function loadPlanContext(userId, planId, clock = {}) {
  const plan = await planService.get(userId, planId); // 404 if not the learner's plan
  if (plan.status === 'archived') {
    throw new DomainError('Archived plans cannot be planned. Set the plan to active first.', 'PLAN_ARCHIVED');
  }
  const today = clock.today ?? new Date().toISOString().slice(0, 10);
  const nowMinutes = clock.nowMinutes ?? 0;

  const [taskRows, availabilityRows, sessionRows, resourceRows, subjects] = await Promise.all([
    planningRepository.tasksForPlan(userId, planId),
    availabilityRepository.listByPlan(userId, planId),
    sessionRepository.listByPlan(userId, planId),
    resourceRepository.listByPlan(userId, planId),
    subjectRepository.listByPlan(userId, planId),
  ]);

  const allSessions = sessionRows.map(toDomainSession);
  // Kept sessions block time and earn credit, except ones already missed.
  const keptSessions = allSessions.filter((s) => s.isKept() && !s.isOverdue(today, nowMinutes));
  const from = maxDate(plan.startDate, today);

  return {
    plan, today, nowMinutes, from,
    horizonEnd: minDate(plan.endDate, addDays(from, 89)),
    taskRows,
    tasks: taskRows.map((row) => new Task(row)),
    availabilityRows,
    calendar: new AvailabilityCalendar(availabilityRows),
    allSessions, keptSessions, resourceRows, subjects,
  };
}