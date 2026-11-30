import { fieldError, notFoundError } from '../middleware/errors.js';
import { taskRepository } from '../repositories/taskRepository.js';
import { scopeRepository } from '../repositories/scopeRepository.js';
import { planService } from './planService.js';
import { Task } from '../domain/task.js';

export class TaskService {
  constructor(tasks, scope, plans) {
    this.tasks = tasks;
    this.scope = scope;
    this.plans = plans;
  }

  async listByPlan(userId, planId, filters) {
    await this.plans.get(userId, planId); // 404 if not the learner's plan
    return this.tasks.listByPlan(userId, planId, filters);
  }

  async create(userId, subjectId, data) {
    const subject = await this.scope.subject(userId, subjectId);
    if (!subject) throw notFoundError('Subject');
    await this.#checkLinks({ subjectId, planId: subject.planId }, data);
    const { resourceIds, ...fields } = data;
    const task = await this.tasks.create(userId, subjectId, fields, resourceIds);
    if (!task) throw notFoundError('Subject');
    return task;
  }

  async update(userId, id, patch) {
    const existing = await this.tasks.findOwned(userId, id);
    if (!existing) throw notFoundError('Task');
    await this.#checkLinks(
      { subjectId: existing.subjectId, planId: existing.planId, selfId: id },
      patch,
    );
    if (patch.status !== undefined) {
      const subtasks = await this.tasks.listSubtasks(userId, id);
      new Task(existing).transitionTo(patch.status, { subtasks }); // throws DomainError -> 409
    }
    const task = await this.tasks.update(userId, id, patch);
    if (!task) throw notFoundError('Task');
    return task;
  }

  async remove(userId, id) {
    if (!(await this.tasks.remove(userId, id))) throw notFoundError('Task');
  }

  async #checkLinks({ subjectId, planId, selfId = null }, { outcomeId, parentTaskId, resourceIds }) {
    if (outcomeId && !(await this.scope.outcomeInSubject(outcomeId, subjectId))) {
      throw fieldError('outcomeId', 'That outcome does not belong to this subject.');
    }
    if (parentTaskId) {
      if (parentTaskId === selfId) {
        throw fieldError('parentTaskId', 'A task cannot be its own parent.');
      }
      if (!(await this.scope.topLevelTaskInSubject(parentTaskId, subjectId))) {
        throw fieldError('parentTaskId', 'Choose a top-level task from the same subject.');
      }
      if (selfId && (await this.scope.hasSubtasks(selfId))) {
        throw fieldError('parentTaskId', 'This task has subtasks, so it cannot become a subtask.');
      }
    }
    if (resourceIds?.length) {
      const found = await this.scope.countResourcesInPlan(resourceIds, planId);
      if (found !== resourceIds.length) {
        throw fieldError('resourceIds', 'One or more resources are not part of this plan.');
      }
    }
  }
}

export const taskService = new TaskService(taskRepository, scopeRepository, planService);