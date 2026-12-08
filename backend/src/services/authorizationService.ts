import mongoose from 'mongoose';
import { AuditAction, DocumentModel, ShareModel, SharePermission } from '../models';
import { IDocument } from '../models/Document';
import { IShare } from '../models/Share';
import { appendAuditLog } from './auditService';

export type DocumentAction = 'VIEW' | 'DOWNLOAD' | 'SHARE' | 'REVOKE' | 'DELETE';

export interface AuthorizationDecision {
  allowed: boolean;
  status: 200 | 403;
  reason?: string;
  accessLevel?: 'OWNER' | SharePermission;
  document?: IDocument;
  share?: IShare;
}

/**
 * Centralized server-side document authorization check.
 * Always revalidates directly against the live MongoDB state on every request.
 */
export async function authorizeDocumentAccess(
  userId: string,
  documentId: string,
  action: DocumentAction
): Promise<AuthorizationDecision> {
  if (!mongoose.isValidObjectId(documentId) || !mongoose.isValidObjectId(userId)) {
    return {
      allowed: false,
      status: 403,
      reason: 'Access denied',
    };
  }

  const document = await DocumentModel.findById(documentId).select('+storageKey');

  if (!document) {
    return {
      allowed: false,
      status: 403,
      reason: 'Access denied',
    };
  }

  // Document owner has full control
  if (document.ownerId.toString() === userId) {
    return {
      allowed: true,
      status: 200,
      accessLevel: 'OWNER',
      document,
    };
  }

  // Check active (non-revoked) share in MongoDB
  const activeShare = await ShareModel.findOne({
    documentId: document._id,
    recipientId: new mongoose.Types.ObjectId(userId),
    revokedAt: null,
  });

  if (!activeShare) {
    return {
      allowed: false,
      status: 403,
      reason: 'Access denied',
      document,
    };
  }

  if (activeShare.permission === SharePermission.VIEW) {
    if (action === 'VIEW') {
      return {
        allowed: true,
        status: 200,
        accessLevel: SharePermission.VIEW,
        document,
        share: activeShare,
      };
    }
    return {
      allowed: false,
      status: 403,
      reason: 'Insufficient permissions for this operation',
      document,
      share: activeShare,
    };
  }

  if (activeShare.permission === SharePermission.DOWNLOAD) {
    if (action === 'VIEW' || action === 'DOWNLOAD') {
      return {
        allowed: true,
        status: 200,
        accessLevel: SharePermission.DOWNLOAD,
        document,
        share: activeShare,
      };
    }
    return {
      allowed: false,
      status: 403,
      reason: 'Insufficient permissions for this operation',
      document,
      share: activeShare,
    };
  }

  return {
    allowed: false,
    status: 403,
    reason: 'Access denied',
    document,
  };
}

/**
 * Helper to record ACCESS_DENIED audit event and return uniform HTTP 403 behavior.
 */
export async function recordAccessDenied(params: {
  actorId: string;
  actorEmail?: string;
  documentId: string;
  documentExists: boolean;
  documentTitle?: string;
  action: DocumentAction | string;
  reason: string;
  ip?: string;
  userAgent?: string;
}): Promise<void> {
  await appendAuditLog({
    actorId: params.actorId,
    action: AuditAction.ACCESS_DENIED,
    documentId: params.documentExists ? params.documentId : null,
    metadata: {
      actorEmail: params.actorEmail,
      attemptedAction: params.action,
      attemptedDocumentId: params.documentId,
      documentTitle: params.documentTitle,
      reason: params.reason,
      ip: params.ip,
      userAgent: params.userAgent,
    },
  });
}
