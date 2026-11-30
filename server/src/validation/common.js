import { z } from 'zod';

export const isoDate = z.iso.date('Enter a valid date (YYYY-MM-DD).');

// Optional text; blank strings are stored as NULL.
export const optionalText = (max) =>
  z.string().trim().max(max).transform((v) => v || null).nullish();

export const atLeastOne = (obj) => Object.keys(obj).length > 0;
export const atLeastOneMessage = 'Provide at least one field to change.';