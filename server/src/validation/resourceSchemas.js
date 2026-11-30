import { z } from 'zod';
import { optionalText, atLeastOne, atLeastOneMessage } from './common.js';

const TYPES = ['reading', 'video', 'note', 'exercise'];

function isHttpUrl(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

const urlField = z
  .string()
  .trim()
  .max(2000)
  .transform((v) => v || null)
  .refine((v) => v === null || isHttpUrl(v), 'Enter a link starting with http:// or https://.')
  .nullish();

const fields = {
  type: z.enum(TYPES, 'Choose a resource type.'),
  title: z.string().trim().min(1, 'Title is required.').max(160),
  url: urlField,
  notes: optionalText(2000),
  estimatedMinutes: z.number().int('Use whole minutes.').min(1).max(1440).nullish(),
  outcomeId: z.number().int().positive().nullish(),
};

export const createResourceSchema = z.object(fields);
export const updateResourceSchema = z
  .object(fields)
  .partial()
  .refine(atLeastOne, { message: atLeastOneMessage });

export const resourceFilterSchema = z.object({
  type: z.enum(TYPES).optional(),
  subjectId: z.coerce.number().int().positive().optional(),
});