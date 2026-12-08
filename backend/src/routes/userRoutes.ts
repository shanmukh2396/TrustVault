import { Router } from 'express';
import { searchRecipients } from '../controllers/sharingController';
import { requireAuth } from '../middleware/authMiddleware';
import { createUserSearchRateLimiter } from '../middleware/rateLimiters';

export function createUserRouter() {
  const router = Router();

  router.use(requireAuth);
  router.get('/search', createUserSearchRateLimiter(), searchRecipients);

  return router;
}
