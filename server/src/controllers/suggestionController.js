import { suggestionService } from '../services/suggestionService.js';
import { toId } from '../utils/ids.js';

export async function listByPlan(req, res) {
  const suggestions = await suggestionService.listByPlan(req.user.id, toId(req.params.planId, 'plan id'), req.filters);
  res.json({ suggestions });
}
export async function generate(req, res) {
  res.status(201).json(await suggestionService.generate(req.user.id, toId(req.params.planId, 'plan id'), req.body));
}
export async function resolve(req, res) {
  res.json(await suggestionService.resolve(req.user.id, toId(req.params.id, 'suggestion id'), req.body));
}