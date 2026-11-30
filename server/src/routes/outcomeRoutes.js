import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { updateOutcomeSchema } from '../validation/subjectSchemas.js';
import * as outcomes from '../controllers/outcomeController.js';

const router = Router();
router.use(requireAuth);

router.patch('/:id', validate(updateOutcomeSchema), outcomes.update);
router.delete('/:id', outcomes.remove);

export default router;