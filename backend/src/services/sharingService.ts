import mongoose from 'mongoose';
import { runInTransaction } from '../db/mongo';
import { AuditAction, ShareModel, SharePermission, UserModel } from '../models';
import { appendAuditLog } from './auditService';
import { authorizeDocumentAccess, recordAccessDenied } from './authorizationService';
import { RequestContextMeta } from './authService';
import { ServiceError } from './documentService';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function searchUsersByEmail(currentUserId: string, emailQuery: string) {
  const normalized = emailQuery.trim().toLowerCase();
  if (normalized.length < 3) {
    return [];
  }

  const users = await UserModel.find(
    {
      _id: { $ne: new mongoose.Types.ObjectId(currentUserId) },
      email: { $regex: escapeRegex(normalized), $options: 'i' },
    },
    { name: 1, email: 1 }
  )
    .sort({ email: 1 })
    .limit(8)
    .lean();

  return users.map((u) => ({
    id: u._id.toString(),
    name: u.name,
    email: u.email,
  }));
}

export async function shareDocument(params: {
  actor: { id: string; email: string; name: string };
  documentId: string;
  recipientEmail: string;
  permission: SharePermission;
  meta: RequestContextMeta;
}) {
  const decision = await authorizeDocumentAccess(params.actor.id, params.documentId, 'SHARE');
  if (!decision.allowed || !decision.document) {
    await recordAccessDenied({
      actorId: params.actor.id,
      actorEmail: params.actor.email,
      documentId: params.documentId,
      documentExists: Boolean(decision.document),
      documentTitle: decision.document?.title,
      action: 'SHARE',
      reason: decision.reason ?? 'Access denied',
      ip: params.meta.ip,
      userAgent: params.meta.userAgent,
    });
    throw new ServiceError('Access denied', 403);
  }

  const normalizedRecipientEmail = params.recipientEmail.trim().toLowerCase();
  const recipient = await UserModel.findOne(
    { email: normalizedRecipientEmail },
    { name: 1, email: 1 }
  ).lean();

  if (!recipient) {
    throw new ServiceError('Recipient user not found.', 404);
  }

  if (recipient._id.toString() === params.actor.id) {
    throw new ServiceError('You cannot share a document with yourself.', 400);
  }

  const existingActive = await ShareModel.findOne({
    documentId: decision.document._id,
    recipientId: recipient._id,
    revokedAt: null,
  }).lean();

  if (existingActive) {
    throw new ServiceError(
      'An active share already exists for this recipient. Update their permission instead.',
      409
    );
  }

  const createdShare = await runInTransaction(async (session) => {
    const [share] = await ShareModel.create(
      [
        {
          documentId: decision.document!._id,
          ownerId: decision.document!.ownerId,
          recipientId: recipient._id,
          permission: params.permission,
          revokedAt: null,
        },
      ],
      session ? { session } : undefined
    );

    await appendAuditLog(
      {
        actorId: params.actor.id,
        action: AuditAction.DOCUMENT_SHARED,
        documentId: decision.document!._id.toString(),
        targetUserId: recipient._id.toString(),
        metadata: {
          actorEmail: params.actor.email,
          actorName: params.actor.name,
          documentTitle: decision.document!.title,
          targetUserEmail: recipient.email,
          targetUserName: recipient.name,
          permission: params.permission,
          shareId: share._id.toString(),
          ip: params.meta.ip,
          userAgent: params.meta.userAgent,
        },
      },
      session
    );

    return share;
  });

  return {
    id: createdShare._id.toString(),
    documentId: createdShare.documentId.toString(),
    ownerId: createdShare.ownerId.toString(),
    recipientId: createdShare.recipientId.toString(),
    recipient: {
      id: recipient._id.toString(),
      name: recipient.name,
      email: recipient.email,
    },
    permission: createdShare.permission,
    createdAt: createdShare.createdAt.toISOString(),
    updatedAt: createdShare.updatedAt.toISOString(),
    revokedAt: null,
    active: true,
  };
}

export async function listDocumentShares(
  actor: { id: string; email: string },
  documentId: string,
  meta: RequestContextMeta
) {
  const decision = await authorizeDocumentAccess(actor.id, documentId, 'SHARE');
  if (!decision.allowed || !decision.document) {
    await recordAccessDenied({
      actorId: actor.id,
      actorEmail: actor.email,
      documentId,
      documentExists: Boolean(decision.document),
      documentTitle: decision.document?.title,
      action: 'SHARE',
      reason: decision.reason ?? 'Access denied',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new ServiceError('Access denied', 403);
  }

  const shares = await ShareModel.find({ documentId: decision.document._id })
    .sort({ revokedAt: 1, createdAt: -1 })
    .lean();

  const recipientIds = Array.from(new Set(shares.map((s) => s.recipientId.toString()))).map(
    (id) => new mongoose.Types.ObjectId(id)
  );
  const recipients =
    recipientIds.length > 0
      ? await UserModel.find({ _id: { $in: recipientIds } }, { name: 1, email: 1 }).lean()
      : [];
  const recipientMap = new Map(
    recipients.map((r) => [r._id.toString(), { id: r._id.toString(), name: r.name, email: r.email }])
  );

  return shares.map((s) => ({
    id: s._id.toString(),
    documentId: s.documentId.toString(),
    ownerId: s.ownerId.toString(),
    recipientId: s.recipientId.toString(),
    recipient: recipientMap.get(s.recipientId.toString()) ?? {
      id: s.recipientId.toString(),
      name: 'Deleted User',
      email: '[deleted]',
    },
    permission: s.permission,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    revokedAt: s.revokedAt ? s.revokedAt.toISOString() : null,
    active: s.revokedAt === null,
  }));
}

export async function updateSharePermission(params: {
  actor: { id: string; email: string; name: string };
  documentId: string;
  shareId: string;
  permission: SharePermission;
  meta: RequestContextMeta;
}) {
  const decision = await authorizeDocumentAccess(params.actor.id, params.documentId, 'SHARE');
  if (!decision.allowed || !decision.document) {
    await recordAccessDenied({
      actorId: params.actor.id,
      actorEmail: params.actor.email,
      documentId: params.documentId,
      documentExists: Boolean(decision.document),
      documentTitle: decision.document?.title,
      action: 'SHARE',
      reason: decision.reason ?? 'Access denied',
      ip: params.meta.ip,
      userAgent: params.meta.userAgent,
    });
    throw new ServiceError('Access denied', 403);
  }

  const existing = await ShareModel.findOne({
    _id: new mongoose.Types.ObjectId(params.shareId),
    documentId: decision.document._id,
  });

  if (!existing) {
    throw new ServiceError('Share record not found.', 404);
  }

  if (existing.revokedAt !== null) {
    throw new ServiceError(
      'Cannot change permission of a revoked share. Create a new share instead.',
      400
    );
  }

  const recipient = await UserModel.findById(existing.recipientId, { name: 1, email: 1 }).lean();
  const recipientPayload = recipient
    ? { id: recipient._id.toString(), name: recipient.name, email: recipient.email }
    : { id: existing.recipientId.toString(), name: 'User', email: '[unknown]' };

  if (existing.permission === params.permission) {
    return {
      id: existing._id.toString(),
      documentId: existing.documentId.toString(),
      ownerId: existing.ownerId.toString(),
      recipientId: existing.recipientId.toString(),
      recipient: recipientPayload,
      permission: existing.permission,
      createdAt: existing.createdAt.toISOString(),
      updatedAt: existing.updatedAt.toISOString(),
      revokedAt: null,
      active: true,
    };
  }

  const previousPermission = existing.permission;

  const updated = await runInTransaction(async (session) => {
    const share = await ShareModel.findOneAndUpdate(
      { _id: existing._id, documentId: decision.document!._id, revokedAt: null },
      { $set: { permission: params.permission } },
      { returnDocument: 'after', runValidators: true, session: session ?? undefined }
    );

    if (!share) {
      throw new ServiceError('Share record no longer active.', 409);
    }

    await appendAuditLog(
      {
        actorId: params.actor.id,
        action: AuditAction.PERMISSION_CHANGED,
        documentId: decision.document!._id.toString(),
        targetUserId: existing.recipientId.toString(),
        metadata: {
          actorEmail: params.actor.email,
          actorName: params.actor.name,
          documentTitle: decision.document!.title,
          targetUserEmail: recipientPayload.email,
          targetUserName: recipientPayload.name,
          shareId: existing._id.toString(),
          previousPermission,
          newPermission: params.permission,
          ip: params.meta.ip,
          userAgent: params.meta.userAgent,
        },
      },
      session
    );

    return share;
  });

  return {
    id: updated._id.toString(),
    documentId: updated.documentId.toString(),
    ownerId: updated.ownerId.toString(),
    recipientId: updated.recipientId.toString(),
    recipient: recipientPayload,
    permission: updated.permission,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
    revokedAt: null,
    active: true,
  };
}

export async function revokeShareAccess(params: {
  actor: { id: string; email: string; name: string };
  documentId: string;
  shareId: string;
  meta: RequestContextMeta;
}) {
  const decision = await authorizeDocumentAccess(params.actor.id, params.documentId, 'REVOKE');
  if (!decision.allowed || !decision.document) {
    await recordAccessDenied({
      actorId: params.actor.id,
      actorEmail: params.actor.email,
      documentId: params.documentId,
      documentExists: Boolean(decision.document),
      documentTitle: decision.document?.title,
      action: 'REVOKE',
      reason: decision.reason ?? 'Access denied',
      ip: params.meta.ip,
      userAgent: params.meta.userAgent,
    });
    throw new ServiceError('Access denied', 403);
  }

  const existing = await ShareModel.findOne({
    _id: new mongoose.Types.ObjectId(params.shareId),
    documentId: decision.document._id,
  });

  if (!existing) {
    throw new ServiceError('Share record not found.', 404);
  }

  if (existing.revokedAt !== null) {
    throw new ServiceError('Access has already been revoked.', 409);
  }

  const recipient = await UserModel.findById(existing.recipientId, { name: 1, email: 1 }).lean();
  const recipientPayload = recipient
    ? { id: recipient._id.toString(), name: recipient.name, email: recipient.email }
    : { id: existing.recipientId.toString(), name: 'User', email: '[unknown]' };

  const revoked = await runInTransaction(async (session) => {
    const share = await ShareModel.findOneAndUpdate(
      { _id: existing._id, documentId: decision.document!._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { returnDocument: 'after', session: session ?? undefined }
    );

    if (!share) {
      throw new ServiceError('Access has already been revoked.', 409);
    }

    await appendAuditLog(
      {
        actorId: params.actor.id,
        action: AuditAction.ACCESS_REVOKED,
        documentId: decision.document!._id.toString(),
        targetUserId: existing.recipientId.toString(),
        metadata: {
          actorEmail: params.actor.email,
          actorName: params.actor.name,
          documentTitle: decision.document!.title,
          targetUserEmail: recipientPayload.email,
          targetUserName: recipientPayload.name,
          shareId: existing._id.toString(),
          revokedPermission: existing.permission,
          ip: params.meta.ip,
          userAgent: params.meta.userAgent,
        },
      },
      session
    );

    return share;
  });

  return {
    id: revoked._id.toString(),
    documentId: revoked.documentId.toString(),
    ownerId: revoked.ownerId.toString(),
    recipientId: revoked.recipientId.toString(),
    recipient: recipientPayload,
    permission: revoked.permission,
    createdAt: revoked.createdAt.toISOString(),
    updatedAt: revoked.updatedAt.toISOString(),
    revokedAt: revoked.revokedAt!.toISOString(),
    active: false,
  };
}
