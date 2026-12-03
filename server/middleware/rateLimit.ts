import rateLimit from 'express-rate-limit';
import type { AuthenticatedRequest } from './auth.js';

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const authReq = req as AuthenticatedRequest;
    return authReq.user?.uid || req.ip || 'anonymous';
  },
  message: {
    error: 'Too many AI requests in a short period. Please wait a few seconds and try again.',
  },
});

export const generalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Rate limit exceeded. Please try again shortly.',
  },
});
