import { z } from 'zod';
import { isoDate, optionalText } from './common.js';

export const KINDS = ['prioritize', 'break_down', 'focus_interval', 'review', 'other'];
export const STATUSES = ['pending', 'accepted', 'dismissed', 'adapted'];

const id = z.number().int().positive();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time like 18:30.');
// Over-long text from a model is trimmed, not treated as an error.
const text = (max) => z.string().trim().min(1).transform((s) => s.slice(0, max));

// What each kind of suggestion does when accepted is defined by its payload.
export const payloadSchemas = {
  prioritize: z.object({
    outcomeId: id,
    priority: z.number().int().min(1, 'Priority is 1 (high) to 3 (low).').max(3, 'Priority is 1 (high) to 3 (low).'),
  }),
  break_down: z.object({
    taskId: id,
    subtasks: z
      .array(z.object({ title: text(160), estimatedMinutes: z.number().int().min(5).max(240) }))
      .min(2, 'Split into at least 2 steps.')
      .max(6, 'Split into at most 6 steps.'),
  }),
  focus_interval: z.object({
    workMinutes: z.number().int().min(15, 'Work blocks are 15 to 90 minutes.').max(90, 'Work blocks are 15 to 90 minutes.'),
    breakMinutes: z.number().int().min(3, 'Breaks are 3 to 30 minutes.').max(30, 'Breaks are 3 to 30 minutes.'),
  }),
  review: z.object({
    date: isoDate,
    startTime: time,
    durationMinutes: z.number().int().min(10, 'Reviews are 10 to 90 minutes.').max(90, 'Reviews are 10 to 90 minutes.'),
    taskIds: z.array(id).min(1).max(5),
    focus: text(200),
  }),
};

// "other" suggestions are advice only. Any payload is ignored.
export function parsePayload(kind, payload) {
  if (kind === 'other') return { success: true, data: null };
  return payloadSchemas[kind].safeParse(payload);
}

// One suggestion in a model reply. The payload is checked separately, per kind.
export const aiSuggestionSchema = z.object({
  kind: z.enum(KINDS),
  title: text(160),
  rationale: z.string().trim().default('').transform((s) => s.slice(0, 500)),
  payload: z.unknown().optional(),
});
export const aiSuggestionEnvelopeSchema = z.object({
  suggestions: z.array(z.unknown()).max(20),
  assumptions: z.array(text(400)).default([]).transform((list) => list.slice(0, 8)),
});

// Request bodies and filters. The browser supplies its own clock.
export const generateSuggestionsSchema = z.object({
  today: isoDate.optional(),
  nowMinutes: z.number().int().min(0).max(1439).optional(),
  guidance: optionalText(500),
});

export const suggestionFilterSchema = z.object({
  status: z.enum(STATUSES).optional(),
  kind: z.enum(KINDS).optional(),
});

export const resolveSuggestionSchema = z
  .object({
    action: z.enum(['accept', 'dismiss', 'adapt'], 'Choose accept, dismiss or adapt.'),
    changes: z
      .object({
        title: z.string().trim().min(1, 'The title cannot be empty.').max(160),
        payload: z.record(z.string(), z.unknown()),
      })
      .partial()
      .optional(),
  })
  .refine((d) => d.action !== 'adapt' || (d.changes && (d.changes.title !== undefined || d.changes.payload !== undefined)), {
    path: ['changes'],
    message: 'Say what you changed.',
  })
  .refine((d) => d.action === 'adapt' || d.changes === undefined, {
    path: ['changes'],
    message: 'Changes are only used when adapting.',
  });