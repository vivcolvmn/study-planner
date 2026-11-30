import { z } from 'zod';
import { isoDate, optionalText, atLeastOne, atLeastOneMessage } from './common.js';

const fields = {
  title: z.string().trim().min(1, 'Title is required.').max(120),
  description: optionalText(2000),
  startDate: isoDate,
  endDate: isoDate,
  status: z.enum(['draft', 'active', 'archived']),
};

export const createPlanSchema = z
  .object({ ...fields, status: fields.status.default('draft') })
  .refine((d) => d.endDate >= d.startDate, {
    path: ['endDate'],
    message: 'End date must be on or after the start date.',
  });

export const updatePlanSchema = z
  .object(fields)
  .partial()
  .refine(atLeastOne, { message: atLeastOneMessage });