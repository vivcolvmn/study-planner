import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { updateSessionSchema } from '../validation/sessionSchemas.js';
import * as sessions from '../controllers/sessionController.js';

const router = Router();
router.use(requireAuth);
router.patch('/:id', validate(updateSessionSchema), sessions.update);
router.delete('/:id', sessions.remove);

export default router;