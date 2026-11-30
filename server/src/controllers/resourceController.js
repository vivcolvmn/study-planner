import { resourceService } from '../services/resourceService.js';
import { toId } from '../utils/ids.js';

export async function listByPlan(req, res) {
  const resources = await resourceService.listByPlan(req.user.id, toId(req.params.planId, 'plan id'), req.filters);
  res.json({ resources });
}
export async function create(req, res) {
  const resource = await resourceService.create(req.user.id, toId(req.params.subjectId, 'subject id'), req.body);
  res.status(201).json({ resource });
}
export async function update(req, res) {
  const resource = await resourceService.update(req.user.id, toId(req.params.id, 'resource id'), req.body);
  res.json({ resource });
}
export async function remove(req, res) {
  await resourceService.remove(req.user.id, toId(req.params.id, 'resource id'));
  res.status(204).end();
}