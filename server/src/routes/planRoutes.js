import { Router } from 'express';
import { validate, validateQuery } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { createPlanSchema, updatePlanSchema } from '../validation/planSchemas.js';
import { createSubjectSchema } from '../validation/subjectSchemas.js';
import { taskFilterSchema } from '../validation/taskSchemas.js';
import { resourceFilterSchema } from '../validation/resourceSchemas.js';
import { createAvailabilitySchema } from '../validation/availabilitySchemas.js';
import * as plans from '../controllers/planController.js';
import * as subjects from '../controllers/subjectController.js';
import * as tasks from '../controllers/taskController.js';
import * as resources from '../controllers/resourceController.js';
import * as availability from '../controllers/availabilityController.js';
import { createSessionSchema, sessionFilterSchema, scheduleSchema } from '../validation/sessionSchemas.js';
import * as sessions from '../controllers/sessionController.js';
import { progressQuerySchema } from '../validation/progressSchemas.js';
import * as progress from '../controllers/progressController.js';
import { aiPlanRequestSchema } from '../validation/aiSchemas.js';
import { aiLimiter } from '../middleware/aiLimiter.js';
import * as ai from '../controllers/aiController.js';
import { questionFilterSchema } from '../validation/questionSchemas.js';
import * as questions from '../controllers/questionController.js';
import * as feedback from '../controllers/feedbackController.js';
import { generateSuggestionsSchema, suggestionFilterSchema } from '../validation/suggestionSchemas.js';
import * as suggestions from '../controllers/suggestionController.js';

const router = Router();
router.use(requireAuth);

router.get('/', plans.list);
router.post('/', validate(createPlanSchema), plans.create);
router.get('/:id', plans.get);
router.patch('/:id', validate(updatePlanSchema), plans.update);
router.delete('/:id', plans.remove);

router.get('/:planId/subjects', subjects.listByPlan);
router.post('/:planId/subjects', validate(createSubjectSchema), subjects.create);

router.get('/:planId/tasks', validateQuery(taskFilterSchema), tasks.listByPlan);
router.get('/:planId/resources', validateQuery(resourceFilterSchema), resources.listByPlan);

router.get('/:planId/availability', availability.listByPlan);
router.post('/:planId/availability', validate(createAvailabilitySchema), availability.create);

router.get('/:planId/sessions', validateQuery(sessionFilterSchema), sessions.listByPlan);
router.post('/:planId/sessions', validate(createSessionSchema), sessions.create);
router.post('/:planId/schedule/preview', validate(scheduleSchema), sessions.previewSchedule);
router.post('/:planId/schedule', validate(scheduleSchema), sessions.applySchedule);

router.get('/:planId/progress', validateQuery(progressQuerySchema), progress.get);

router.post('/:planId/ai/plan', aiLimiter, validate(aiPlanRequestSchema), ai.generatePlan);
router.get('/:planId/ai/generations', ai.listForPlan);

router.get('/:planId/questions', validateQuery(questionFilterSchema), questions.listByPlan);
router.get('/:planId/feedback', feedback.listByPlan);

router.get('/:planId/suggestions', validateQuery(suggestionFilterSchema), suggestions.listByPlan);
router.post('/:planId/suggestions/generate', aiLimiter, validate(generateSuggestionsSchema), suggestions.generate);



export default router;