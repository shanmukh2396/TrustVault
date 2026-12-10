import { Router } from 'express';
import {
  changePassword,
  login,
  logout,
  me,
  register,
  sessionStatus,
  updateProfile,
} from '../controllers/authController';
import { requireAuth } from '../middleware/authMiddleware';
import { requireCsrf } from '../middleware/csrfMiddleware';
import {
  createLoginRateLimiter,
  createPasswordChangeRateLimiter,
} from '../middleware/rateLimiters';

export function createAuthRouter(loginMaxAttempts?: number) {
  const router = Router();
  const authLimiter = createLoginRateLimiter(loginMaxAttempts);
  const passwordChangeLimiter = createPasswordChangeRateLimiter(loginMaxAttempts);

  router.post('/register', authLimiter, register);
  router.post('/login', authLimiter, login);
  router.post('/logout', requireAuth, requireCsrf, logout);
  router.get('/session', sessionStatus);
  router.get('/me', requireAuth, me);
  router.patch('/profile', requireAuth, requireCsrf, updateProfile);
  router.patch(
    '/change-password',
    passwordChangeLimiter,
    requireAuth,
    requireCsrf,
    changePassword
  );

  return router;
}
