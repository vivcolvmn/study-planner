import { outcomeService } from '../services/outcomeService.js';
import { toId } from '../utils/ids.js';

export async function update(req, res) {
  const outcome = await outcomeService.update(req.user.id, toId(req.params.id, 'outcome id'), req.body);
  res.json({ outcome });
}
export async function remove(req, res) {
  await outcomeService.remove(req.user.id, toId(req.params.id, 'outcome id'));
  res.status(204).end();
}