import { z } from 'zod';
import { isoDate, atLeastOne, atLeastOneMessage } from './common.js';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time like 18:30.');
const weekday = z.number().int().min(0, 'Weekday must be 0 (Sunday) to 6 (Saturday).').max(6, 'Weekday must be 0 (Sunday) to 6 (Saturday).');

export const createAvailabilitySchema = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('weekly'), weekday, startTime: time, endTime: time }),
    z.object({
      kind: z.literal('exception'),
      onDate: isoDate,
      startTime: time,
      endTime: time,
      available: z.boolean('Say whether this adds study time or blocks it.'),
    }),
  ])
  .refine((d) => d.endTime > d.startTime, {
    path: ['endTime'],
    message: 'End time must be after the start time.',
  });

export const updateAvailabilitySchema = z
  .object({ weekday, onDate: isoDate, startTime: time, endTime: time, available: z.boolean() })
  .partial()
  .refine(atLeastOne, { message: atLeastOneMessage });