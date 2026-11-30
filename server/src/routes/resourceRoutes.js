import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { updateResourceSchema } from '../validation/resourceSchemas.js';
import * as resources from '../controllers/resourceController.js';

const router = Router();
router.use(requireAuth);
router.patch('/:id', validate(updateResourceSchema), resources.update);
router.delete('/:id', resources.remove);

export default router;