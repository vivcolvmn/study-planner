import { z } from 'zod';
import { optionalText, atLeastOne, atLeastOneMessage } from './common.js';

const outcomeId = z.number().int().positive().nullish();
// Over-long text from a model is trimmed, not treated as an error.
const text = (max) => z.string().trim().min(1).transform((s) => s.slice(0, max));

export const generateQuestionsSchema = z.object({
  outcomeId,
  count: z.number('Enter how many questions you want.').int().min(1, 'Ask for at least 1 question.').max(10, 'Ask for 10 questions or fewer.').default(5),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
});

export const createQuestionSchema = z.object({
  question: z.string().trim().min(1, 'Write the question.').max(1000),
  answer: optionalText(2000),
  outcomeId,
});

// Learners can set unreviewed, approved or rejected. "edited" is set automatically
// when an AI question's text is changed.
export const updateQuestionSchema = z
  .object({
    question: z.string().trim().min(1, 'The question cannot be empty.').max(1000),
    answer: optionalText(2000),
    outcomeId,
    reviewStatus: z.enum(['unreviewed', 'approved', 'rejected']),
  })
  .partial()
  .refine(atLeastOne, { message: atLeastOneMessage });

export const questionFilterSchema = z.object({
  subjectId: z.coerce.number().int().positive().optional(),
  outcomeId: z.coerce.number().int().positive().optional(),
  reviewStatus: z.enum(['unreviewed', 'approved', 'edited', 'rejected']).optional(),
});

// What the model must return. Questions are checked one by one, so a bad one is skipped.
export const aiQuestionEnvelopeSchema = z.object({ questions: z.array(z.unknown()).max(20) });
export const aiQuestionSchema = z.object({
  outcomeId,
  question: text(1000),
  answer: text(2000),
});