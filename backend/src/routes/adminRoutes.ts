import { Router } from 'express';
import {
  listAllAuditLogs,
  listDocumentsMetadata,
  listUsers,
} from '../controllers/adminController';
import { requireAdmin, requireAuth } from '../middleware/authMiddleware';

export function createAdminRouter() {
  const router = Router();

  router.use(requireAuth, requireAdmin);

  router.get('/users', listUsers);
  router.get('/documents', listDocumentsMetadata);
  router.get('/audit', listAllAuditLogs);

  return router;
}
