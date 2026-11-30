import { sessionService } from '../services/sessionService.js';
import { toId } from '../utils/ids.js';

const planId = (req) => toId(req.params.planId, 'plan id');

export async function listByPlan(req, res) {
  res.json({ sessions: await sessionService.listByPlan(req.user.id, planId(req), req.filters) });
}
export async function create(req, res) {
  res.status(201).json(await sessionService.create(req.user.id, planId(req), req.body));
}
export async function update(req, res) {
  res.json(await sessionService.update(req.user.id, toId(req.params.id, 'session id'), req.body));
}
export async function remove(req, res) {
  await sessionService.remove(req.user.id, toId(req.params.id, 'session id'));
  res.status(204).end();
}
export async function previewSchedule(req, res) {
  res.json(await sessionService.previewSchedule(req.user.id, planId(req), req.body));
}
export async function applySchedule(req, res) {
  res.json(await sessionService.applySchedule(req.user.id, planId(req), req.body));
}