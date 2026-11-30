import { planService } from '../services/planService.js';
import { toId } from '../utils/ids.js';

export async function list(req, res) {
  res.json({ plans: await planService.list(req.user.id) });
}
export async function create(req, res) {
  res.status(201).json({ plan: await planService.create(req.user.id, req.body) });
}
export async function get(req, res) {
  res.json({ plan: await planService.get(req.user.id, toId(req.params.id, 'plan id')) });
}
export async function update(req, res) {
  const plan = await planService.update(req.user.id, toId(req.params.id, 'plan id'), req.body);
  res.json({ plan });
}
export async function remove(req, res) {
  await planService.remove(req.user.id, toId(req.params.id, 'plan id'));
  res.status(204).end();
}