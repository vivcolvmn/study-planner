import { questionService } from '../services/questionService.js';
import { toId } from '../utils/ids.js';

export async function listByPlan(req, res) {
  const questions = await questionService.listByPlan(req.user.id, toId(req.params.planId, 'plan id'), req.filters);
  res.json({ questions });
}
export async function generate(req, res) {
  res.status(201).json(await questionService.generate(req.user.id, toId(req.params.subjectId, 'subject id'), req.body));
}
export async function create(req, res) {
  const question = await questionService.create(req.user.id, toId(req.params.subjectId, 'subject id'), req.body);
  res.status(201).json({ question });
}
export async function update(req, res) {
  const question = await questionService.update(req.user.id, toId(req.params.id, 'question id'), req.body);
  res.json({ question });
}
export async function remove(req, res) {
  await questionService.remove(req.user.id, toId(req.params.id, 'question id'));
  res.status(204).end();
}