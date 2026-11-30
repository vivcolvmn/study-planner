import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/aiLimiter.js';
import { updateSubjectSchema, createOutcomeSchema } from '../validation/subjectSchemas.js';
import { createTaskSchema } from '../validation/taskSchemas.js';
import { createResourceSchema } from '../validation/resourceSchemas.js';
import { createQuestionSchema, generateQuestionsSchema } from '../validation/questionSchemas.js';
import * as subjects from '../controllers/subjectController.js';
import * as tasks from '../controllers/taskController.js';
import * as resources from '../controllers/resourceController.js';
import * as questions from '../controllers/questionController.js';

const router = Router();
router.use(requireAuth);

router.patch('/:id', validate(updateSubjectSchema), subjects.update);
router.delete('/:id', subjects.remove);
router.post('/:subjectId/outcomes', validate(createOutcomeSchema), subjects.createOutcome);
router.post('/:subjectId/tasks', validate(createTaskSchema), tasks.create);
router.post('/:subjectId/resources', validate(createResourceSchema), resources.create);
router.post('/:subjectId/questions', validate(createQuestionSchema), questions.create);
router.post('/:subjectId/questions/generate', aiLimiter, validate(generateQuestionsSchema), questions.generate);

export default router;