import { AppError } from '../middleware/errors.js';

export function toId(value, label = 'id') {
  if (!/^\d{1,15}$/.test(String(value)) || Number(value) < 1) {
    throw new AppError(400, `Invalid ${label}.`);
  }
  return Number(value);
}