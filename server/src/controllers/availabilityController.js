import { availabilityService } from '../services/availabilityService.js';
import { toId } from '../utils/ids.js';

export async function listByPlan(req, res) {
  const availability = await availabilityService.listByPlan(req.user.id, toId(req.params.planId, 'plan id'));
  res.json({ availability });
}
export async function create(req, res) {
  const entry = await availabilityService.create(req.user.id, toId(req.params.planId, 'plan id'), req.body);
  res.status(201).json({ entry });
}
export async function update(req, res) {
  const entry = await availabilityService.update(req.user.id, toId(req.params.id, 'availability id'), req.body);
  res.json({ entry });
}
export async function remove(req, res) {
  await availabilityService.remove(req.user.id, toId(req.params.id, 'availability id'));
  res.status(204).end();
}