import { Router } from 'express';
import { login, logout, me, register, sessionStatus, updateProfile } from '../controllers/authController';
import { requireAuth } from '../middleware/authMiddleware';
import { requireCsrf } from '../middleware/csrfMiddleware';
import { createLoginRateLimiter } from '../middleware/rateLimiters';

export function createAuthRouter(loginMaxAttempts?: number) {
  const router = Router();
  const authLimiter = createLoginRateLimiter(loginMaxAttempts);

  router.post('/register', authLimiter, register);
  router.post('/login', authLimiter, login);
  router.post('/logout', requireAuth, requireCsrf, logout);
  router.get('/session', sessionStatus);
  router.get('/me', requireAuth, me);
  router.patch('/profile', requireAuth, requireCsrf, updateProfile);

  return router;
}
