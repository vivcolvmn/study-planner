import { taskService } from '../services/taskService.js';
import { toId } from '../utils/ids.js';

export async function listByPlan(req, res) {
  const tasks = await taskService.listByPlan(req.user.id, toId(req.params.planId, 'plan id'), req.filters);
  res.json({ tasks });
}
export async function create(req, res) {
  const task = await taskService.create(req.user.id, toId(req.params.subjectId, 'subject id'), req.body);
  res.status(201).json({ task });
}
export async function update(req, res) {
  const task = await taskService.update(req.user.id, toId(req.params.id, 'task id'), req.body);
  res.json({ task });
}
export async function remove(req, res) {
  await taskService.remove(req.user.id, toId(req.params.id, 'task id'));
  res.status(204).end();
}