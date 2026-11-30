import { progressService } from '../services/progressService.js';
import { toId } from '../utils/ids.js';

export async function get(req, res) {
  res.json(await progressService.report(req.user.id, toId(req.params.planId, 'plan id'), req.filters));
}