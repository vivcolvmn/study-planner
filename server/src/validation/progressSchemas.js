import { z } from 'zod';
import { isoDate } from './common.js';

// The browser supplies its own clock so the server never has to guess the timezone.
export const progressQuerySchema = z.object({
  today: isoDate.optional(),
  nowMinutes: z.coerce.number().int().min(0).max(1439).optional(),
});