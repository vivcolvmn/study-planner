import { aiPlanService } from '../services/aiPlanService.js';
import { toId } from '../utils/ids.js';

export function status(req, res) {
  res.json(aiPlanService.status());
}
export async function generatePlan(req, res) {
  const generation = await aiPlanService.generatePlan(req.user.id, toId(req.params.planId, 'plan id'), req.body);
  res.status(201).json({ generation });
}
export async function listForPlan(req, res) {
  res.json({ generations: await aiPlanService.listForPlan(req.user.id, toId(req.params.planId, 'plan id')) });
}
export async function get(req, res) {
  res.json({ generation: await aiPlanService.get(req.user.id, toId(req.params.id, 'proposal id')) });
}
export async function accept(req, res) {
  res.json(await aiPlanService.acceptPlan(req.user.id, toId(req.params.id, 'proposal id'), req.body));
}
export async function reject(req, res) {
  res.json({ generation: await aiPlanService.rejectPlan(req.user.id, toId(req.params.id, 'proposal id')) });
}