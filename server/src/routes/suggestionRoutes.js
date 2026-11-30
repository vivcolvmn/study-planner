import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { resolveSuggestionSchema } from '../validation/suggestionSchemas.js';
import { feedbackSchema } from '../validation/feedbackSchemas.js';
import * as suggestions from '../controllers/suggestionController.js';
import * as feedback from '../controllers/feedbackController.js';

const router = Router();
router.use(requireAuth);

router.post('/:id/resolve', validate(resolveSuggestionSchema), suggestions.resolve);
router.put('/:id/feedback', validate(feedbackSchema), feedback.forSuggestion);

export default router;