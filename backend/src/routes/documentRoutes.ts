import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env';
import {
  downloadDocument,
  getDetails,
  listOwned,
  listShared,
  removeDocument,
  upload,
  viewDocument,
} from '../controllers/documentController';
import {
  createShare,
  deleteShare,
  getShares,
  patchShare,
} from '../controllers/sharingController';
import { requireAuth } from '../middleware/authMiddleware';
import { requireCsrf } from '../middleware/csrfMiddleware';

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_FILE_SIZE_BYTES,
    files: 1,
  },
});

export function createDocumentRouter() {
  const router = Router();

  router.use(requireAuth);

  router.post('/upload', requireCsrf, uploadMiddleware.single('file'), upload);
  router.get('/owned', listOwned);
  router.get('/shared-with-me', listShared);
  router.get('/:id', getDetails);
  router.get('/:id/view', viewDocument);
  router.get('/:id/download', downloadDocument);
  router.delete('/:id', requireCsrf, removeDocument);

  // Document sharing routes
  router.post('/:id/share', requireCsrf, createShare);
  router.get('/:id/shares', getShares);
  router.patch('/:id/shares/:shareId', requireCsrf, patchShare);
  router.delete('/:id/shares/:shareId', requireCsrf, deleteShare);

  return router;
}
