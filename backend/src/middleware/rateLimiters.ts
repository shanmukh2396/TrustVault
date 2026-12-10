import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

export function createLoginRateLimiter(maxAttempts = env.RATE_LIMIT_LOGIN_MAX) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: maxAttempts,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many authentication attempts. Please try again later.',
    },
  });
}

export function createApiRateLimiter(maxRequests = env.RATE_LIMIT_API_MAX) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Rate limit exceeded. Please slow down and try again shortly.',
    },
  });
}

export function createUserSearchRateLimiter() {
  return rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many user search requests. Please wait a moment.',
    },
  });
}

export function createPasswordChangeRateLimiter(maxAttempts = env.RATE_LIMIT_LOGIN_MAX) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: maxAttempts,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many password change attempts. Please try again later.',
    },
  });
}
