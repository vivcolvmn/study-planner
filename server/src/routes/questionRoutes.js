import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { updateQuestionSchema } from '../validation/questionSchemas.js';
import { feedbackSchema } from '../validation/feedbackSchemas.js';
import * as questions from '../controllers/questionController.js';
import * as feedback from '../controllers/feedbackController.js';

const router = Router();
router.use(requireAuth);

router.patch('/:id', validate(updateQuestionSchema), questions.update);
router.delete('/:id', questions.remove);
router.put('/:id/feedback', validate(feedbackSchema), feedback.forQuestion);

export default router;