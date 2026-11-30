import { z } from 'zod';
import { isoDate, optionalText, atLeastOne, atLeastOneMessage } from './common.js';

const STATUSES = ['not_started', 'in_progress', 'complete'];
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time like 18:30.');
const duration = z
  .number('Enter the length in minutes.')
  .int('Use whole minutes.')
  .min(5, 'Sessions are at least 5 minutes.')
  .max(480, 'Sessions are at most 8 hours.');
const taskIds = z
  .array(z.number().int().positive())
  .max(20)
  .transform((ids) => [...new Set(ids)]);

export const createSessionSchema = z.object({
  date: isoDate,
  startTime: time,
  durationMinutes: duration,
  taskIds: taskIds.default([]),
  notes: optionalText(1000),
});

export const updateSessionSchema = z
  .object({
    date: isoDate,
    startTime: time,
    durationMinutes: duration,
    status: z.enum(STATUSES),
    taskIds,
    notes: optionalText(1000),
    locked: z.boolean(),
  })
  .partial()
  .refine(atLeastOne, { message: atLeastOneMessage });

export const sessionFilterSchema = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  status: z.enum(STATUSES).optional(),
});

// The browser supplies its own clock so the server never has to guess the timezone.
export const scheduleSchema = z.object({
  today: isoDate.optional(),
  nowMinutes: z.number().int().min(0).max(1439).optional(),
});