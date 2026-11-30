import { authService } from '../services/authService.js';
import { AppError } from '../middleware/errors.js';
import { setAuthCookie, clearAuthCookie } from '../middleware/auth.js';

export async function register(req, res) {
  const user = await authService.register(req.body);
  setAuthCookie(res, authService.issueToken(user));
  res.status(201).json({ user });
}

export async function login(req, res) {
  const user = await authService.login(req.body);
  setAuthCookie(res, authService.issueToken(user));
  res.json({ user });
}

export function logout(req, res) {
  clearAuthCookie(res);
  res.status(204).end();
}

export async function me(req, res) {
  const user = await authService.getUser(req.user.id);
  if (!user) {
    clearAuthCookie(res);
    throw new AppError(401, 'Please sign in to continue.');
  }
  res.json({ user });
}