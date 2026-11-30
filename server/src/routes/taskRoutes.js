import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { updateTaskSchema } from '../validation/taskSchemas.js';
import * as tasks from '../controllers/taskController.js';

const router = Router();
router.use(requireAuth);
router.patch('/:id', validate(updateTaskSchema), tasks.update);
router.delete('/:id', tasks.remove);

export default router;