import { DomainError } from '../domain/errors.js';

export class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFoundError = (what = 'Item') => new AppError(404, `${what} not found.`);

export function notFound(req, res) {
  res.status(404).json({ error: { message: 'Not found.' } });
}

export const fieldError = (field, message) =>
  new AppError(400, 'Please fix the highlighted fields.', [{ field, message }]);

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const status = err instanceof DomainError
    ? 409
    : Number.isInteger(err.status) ? err.status : 500;
  if (status >= 500) console.error(err);

  // Server errors hide behind a generic message unless the error marks itself safe to show.
  const expose = status < 500 || err.expose === true;
  const message = !expose
    ? 'Something went wrong on our side. Please try again.'
    : err.type === 'entity.parse.failed'
      ? 'Request body is not valid JSON.'
      : err.message;

  res.status(status).json({ error: { message, details: err.details } });
}