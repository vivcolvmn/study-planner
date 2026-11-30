import { z } from 'zod';
import { isoDate, optionalText } from './common.js';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time like 18:30.');
const id = z.number().int().positive();
// Over-long text from a model is trimmed, not treated as an error.
const text = (max) => z.string().trim().min(1).transform((s) => s.slice(0, max));

// Request body for POST /plans/:planId/ai/plan. The browser supplies its own clock.
export const aiPlanRequestSchema = z.object({
  today: isoDate.optional(),
  nowMinutes: z.number().int().min(0).max(1439).optional(),
  guidance: optionalText(500),
});

// What the model must return. Sessions are checked one by one later, so one bad
// session does not throw away the rest of the reply.
export const aiPlanEnvelopeSchema = z.object({
  sessions: z.array(z.unknown()).max(300),
  assumptions: z.array(text(400)).min(1).transform((list) => list.slice(0, 12)),
  risks: z.array(text(400)).default([]).transform((list) => list.slice(0, 8)),
});

export const aiSessionSchema = z.object({
  date: isoDate,
  startTime: time,
  durationMinutes: z.number().int().min(5).max(480),
  taskIds: z.array(id).max(10),
  resourceIds: z.array(id).max(10).default([]),
  focus: text(200),
  rationale: z.string().trim().default('').transform((s) => s.slice(0, 500)),
});