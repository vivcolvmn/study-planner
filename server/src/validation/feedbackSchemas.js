import { z } from 'zod';

export const feedbackSchema = z
  .object({
    rating: z
      .number('Rating must be a number from 1 to 5.')
      .int('Rating must be a whole number.')
      .min(1, 'Rating must be 1 to 5.')
      .max(5, 'Rating must be 1 to 5.')
      .nullish(),
    correction: z.string().trim().max(1000).transform((v) => v || null).nullish(),
  })
  .refine((d) => d.rating != null || d.correction != null, {
    path: ['rating'],
    message: 'Give a rating, a correction, or both.',
  });