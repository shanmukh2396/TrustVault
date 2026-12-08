import { NextFunction, Request, Response } from 'express';
import { DocumentModel } from '../models';
import { verifyAuditChain } from '../services/auditService';
import { recordAccessDenied } from '../services/authorizationService';
import { getScopedAuditLogs } from '../services/dashboardService';
import { ServiceError } from '../services/documentService';
import { auditQuerySchema, objectIdParamSchema } from '../validators/schemas';

export async function getMyDocumentsAudit(req: Request, res: Response, next: NextFunction) {
  try {
    const query = auditQuerySchema.parse(req.query);

    if (query.documentId) {
      const doc = await DocumentModel.findById(query.documentId, { ownerId: 1, title: 1 }).lean();
      if (!doc || doc.ownerId.toString() !== req.user!.id) {
        await recordAccessDenied({
          actorId: req.user!.id,
          actorEmail: req.user!.email,
          documentId: query.documentId,
          documentExists: Boolean(doc),
          documentTitle: doc?.title,
          action: 'AUDIT_VIEW',
          reason: 'Only the document owner can view document audit logs.',
          ip: req.ip,
          userAgent: req.get('user-agent'),
        });
        throw new ServiceError('Access denied', 403);
      }
    }

    const logs = await getScopedAuditLogs({
      userId: req.user!.id,
      documentId: query.documentId,
      action: query.action,
      search: query.search,
      startDate: query.startDate ? new Date(query.startDate) : undefined,
      endDate: query.endDate ? new Date(query.endDate) : undefined,
    });

    res.status(200).json({ logs });
  } catch (err) {
    next(err);
  }
}

export async function getDocumentAudit(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = objectIdParamSchema.parse(req.params);
    const query = auditQuerySchema.parse(req.query);

    const doc = await DocumentModel.findById(id, { ownerId: 1, title: 1 }).lean();

    if (!doc || doc.ownerId.toString() !== req.user!.id) {
      await recordAccessDenied({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        documentId: id,
        documentExists: Boolean(doc),
        documentTitle: doc?.title,
        action: 'AUDIT_VIEW',
        reason: 'Only the document owner can view document audit history.',
        ip: req.ip,
        userAgent: req.get('user-agent'),
      });
      throw new ServiceError('Access denied', 403);
    }

    const logs = await getScopedAuditLogs({
      userId: req.user!.id,
      documentId: id,
      action: query.action,
      search: query.search,
      startDate: query.startDate ? new Date(query.startDate) : undefined,
      endDate: query.endDate ? new Date(query.endDate) : undefined,
    });

    res.status(200).json({ logs });
  } catch (err) {
    next(err);
  }
}

export async function verifyIntegrity(_req: Request, res: Response, next: NextFunction) {
  try {
    const verification = await verifyAuditChain();
    res.status(200).json({ verification });
  } catch (err) {
    next(err);
  }
}
