import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { updateAvailabilitySchema } from '../validation/availabilitySchemas.js';
import * as availability from '../controllers/availabilityController.js';

const router = Router();
router.use(requireAuth);
router.patch('/:id', validate(updateAvailabilitySchema), availability.update);
router.delete('/:id', availability.remove);

export default router;