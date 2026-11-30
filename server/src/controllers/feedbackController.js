import { feedbackService } from '../services/feedbackService.js';
import { toId } from '../utils/ids.js';

const submit = (type) => async (req, res) => {
  const feedback = await feedbackService.submit(req.user.id, type, toId(req.params.id, `${type} id`), req.body);
  res.json({ feedback });
};

export const forGeneration = submit('generation');
export const forQuestion = submit('question');
export const forSuggestion = submit('suggestion'); // wired up in the suggestions step

export async function listByPlan(req, res) {
  const feedback = await feedbackService.listByPlan(req.user.id, toId(req.params.planId, 'plan id'));
  res.json({ feedback });
}