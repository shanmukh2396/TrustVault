import { Router } from 'express';
import {
  getDocumentAudit,
  getMyDocumentsAudit,
  verifyIntegrity,
} from '../controllers/auditController';
import { requireAuth } from '../middleware/authMiddleware';

export function createAuditRouter() {
  const router = Router();

  router.use(requireAuth);

  router.get('/my-documents', getMyDocumentsAudit);
  router.get('/document/:id', getDocumentAudit);
  router.get('/verify', verifyIntegrity);

  return router;
}
