import { subjectService } from '../services/subjectService.js';
import { outcomeService } from '../services/outcomeService.js';
import { toId } from '../utils/ids.js';

export async function listByPlan(req, res) {
  const subjects = await subjectService.listByPlan(req.user.id, toId(req.params.planId, 'plan id'));
  res.json({ subjects });
}
export async function create(req, res) {
  const subject = await subjectService.create(req.user.id, toId(req.params.planId, 'plan id'), req.body);
  res.status(201).json({ subject });
}
export async function update(req, res) {
  const subject = await subjectService.update(req.user.id, toId(req.params.id, 'subject id'), req.body);
  res.json({ subject });
}
export async function remove(req, res) {
  await subjectService.remove(req.user.id, toId(req.params.id, 'subject id'));
  res.status(204).end();
}
export async function createOutcome(req, res) {
  const outcome = await outcomeService.create(req.user.id, toId(req.params.subjectId, 'subject id'), req.body);
  res.status(201).json({ outcome });
}