import { z } from 'zod';
import { isoDate, optionalText, atLeastOne, atLeastOneMessage } from './common.js';

const positiveId = z.number().int().positive();
const STATUSES = ['not_started', 'in_progress', 'complete'];

// No defaults here: defaults on a partial() schema would overwrite fields on PATCH.
const fields = {
  title: z.string().trim().min(1, 'Title is required.').max(160),
  notes: optionalText(2000),
  estimatedMinutes: z
    .number('Enter the estimate in minutes.')
    .int('Use whole minutes.')
    .min(5, 'Estimate at least 5 minutes.')
    .max(1440, 'Estimate must be 24 hours or less.'),
  deadline: isoDate.nullish(),
  status: z.enum(STATUSES),
  outcomeId: positiveId.nullish(),
  parentTaskId: positiveId.nullish(),
  resourceIds: z.array(positiveId).max(20).transform((ids) => [...new Set(ids)]),
};

export const createTaskSchema = z.object({
  ...fields,
  estimatedMinutes: fields.estimatedMinutes.default(30),
  status: fields.status.default('not_started'),
  resourceIds: fields.resourceIds.default([]),
});

export const updateTaskSchema = z
  .object(fields)
  .partial()
  .refine(atLeastOne, { message: atLeastOneMessage });

export const taskFilterSchema = z.object({
  status: z.enum(STATUSES).optional(),
  subjectId: z.coerce.number().int().positive().optional(),
  outcomeId: z.coerce.number().int().positive().optional(),
});