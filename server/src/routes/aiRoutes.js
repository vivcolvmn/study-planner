import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { scheduleSchema } from '../validation/sessionSchemas.js';
import { feedbackSchema } from '../validation/feedbackSchemas.js';
import * as ai from '../controllers/aiController.js';
import * as feedback from '../controllers/feedbackController.js';

const router = Router();
router.use(requireAuth);

router.get('/status', ai.status);
router.get('/generations/:id', ai.get);
router.post('/generations/:id/accept', validate(scheduleSchema), ai.accept);
router.post('/generations/:id/reject', ai.reject);
router.put('/generations/:id/feedback', validate(feedbackSchema), feedback.forGeneration);

export default router;