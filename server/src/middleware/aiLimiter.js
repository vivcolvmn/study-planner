import rateLimit from 'express-rate-limit';

// Free AI tiers have small quotas, so each learner gets a modest hourly allowance.
// Must run after requireAuth so req.user exists.
export const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => `user:${req.user.id}`,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { message: 'You have reached the hourly limit for AI requests. Please try again later.' } },
});