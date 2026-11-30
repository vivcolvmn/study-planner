import { env } from '../config/env.js';
import { AppError } from './errors.js';
import { authService } from '../services/authService.js';

export const COOKIE_NAME = 'study_token';

export const cookieBase = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.cookieSameSite,
  path: '/',
};

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    ...cookieBase,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieBase);
}

export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) throw new AppError(401, 'Please sign in to continue.');
  try {
    const payload = authService.verifyToken(token);
    req.user = { id: Number(payload.sub) };
  } catch {
    throw new AppError(401, 'Your session has expired. Please sign in again.');
  }
  next();
}