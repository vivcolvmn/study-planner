import { AppError } from './errors.js';

export const validate = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    throw new AppError(
      400,
      'Please fix the highlighted fields.',
      result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    );
  }
  req.body = result.data;
  next();
};

// Express 5 makes req.query read-only, so validated filters go on req.filters.
export const validateQuery = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    throw new AppError(
      400,
      'Those filters are not valid.',
      result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    );
  }
  req.filters = result.data;
  next();
};