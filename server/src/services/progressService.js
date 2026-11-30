import { Task } from '../domain/task.js';
import { ProgressTracker } from '../domain/progressTracker.js';
import { planningRepository } from '../repositories/planningRepository.js';
import { sessionRepository } from '../repositories/sessionRepository.js';
import { subjectRepository } from '../repositories/subjectRepository.js';
import { toDomainSession } from './sessionMapper.js';
import { planService } from './planService.js';

export class ProgressService {
  constructor(planning, sessions, subjects, plans) {
    this.planning = planning;
    this.sessions = sessions;
    this.subjects = subjects;
    this.plans = plans;
  }

  async report(userId, planId, clock = {}) {
    const plan = await this.plans.get(userId, planId); // 404 if not the learner's plan
    const today = clock.today ?? new Date().toISOString().slice(0, 10);
    const nowMinutes = clock.nowMinutes ?? 0;

    const [taskRows, sessionRows, subjects] = await Promise.all([
      this.planning.tasksForPlan(userId, planId),
      this.sessions.listByPlan(userId, planId),
      this.subjects.listByPlan(userId, planId),
    ]);

    const tracker = new ProgressTracker({
      tasks: taskRows.map((row) => new Task(row)),
      sessions: sessionRows.map(toDomainSession),
      subjects,
      today,
      nowMinutes,
    });

    return {
      plan: {
        id: plan.id, title: plan.title, startDate: plan.startDate,
        endDate: plan.endDate, status: plan.status,
      },
      asOf: { today, nowMinutes },
      ...tracker.report(),
    };
  }
}

export const progressService = new ProgressService(
  planningRepository,
  sessionRepository,
  subjectRepository,
  planService,
);