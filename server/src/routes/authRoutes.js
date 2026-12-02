import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import * as auth from '../controllers/authController.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errors.js';

const emailField = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.').max(254));

const registerSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password must be 72 characters or fewer.'),
  displayName: z.string().trim().min(1, 'Name is required.').max(80),
});

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Password is required.').max(72),
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts. Please try again later.' } },
});

const requireOpenSignups = (req, res, next) => {
  if (!env.registrationOpen) throw new AppError(403, 'Sign-ups are closed on this server.');
  next();
};

const router = Router();
router.post('/register', requireOpenSignups, authLimiter, validate(registerSchema), auth.register);
router.post('/login', authLimiter, validate(loginSchema), auth.login);
router.post('/logout', auth.logout);
router.get('/me', requireAuth, auth.me);

export default router;