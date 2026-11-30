import { z } from 'zod';
import { isoDate, optionalText, atLeastOne, atLeastOneMessage } from './common.js';

const subjectFields = {
  name: z.string().trim().min(1, 'Name is required.').max(80),
  description: optionalText(1000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex color like #2f855a.').nullish(),
};

export const createSubjectSchema = z.object(subjectFields);
export const updateSubjectSchema = z
  .object(subjectFields)
  .partial()
  .refine(atLeastOne, { message: atLeastOneMessage });

const priorityMessage = 'Priority must be 1 (high), 2 (medium) or 3 (low).';
const outcomeFields = {
  description: z.string().trim().min(1, 'Describe the outcome.').max(500),
  priority: z.number(priorityMessage).int(priorityMessage).min(1, priorityMessage).max(3, priorityMessage),
  targetDate: isoDate.nullish(),
};

export const createOutcomeSchema = z.object({
  ...outcomeFields,
  priority: outcomeFields.priority.default(2),
});
export const updateOutcomeSchema = z
  .object(outcomeFields)
  .partial()
  .refine(atLeastOne, { message: atLeastOneMessage });