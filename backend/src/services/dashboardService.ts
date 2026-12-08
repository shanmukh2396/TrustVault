import mongoose from 'mongoose';
import {
  AuditAction,
  AuditLogModel,
  DocumentModel,
  ShareModel,
  UserModel,
} from '../models';
import { formatAuditLogs } from './auditService';

export async function getUserDashboardStats(userId: string) {
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const [
    totalOwnedDocuments,
    distinctSharedDocs,
    documentsSharedWithMeCount,
    activeSharingPermissions,
    revokedPermissions,
    recentUploads,
    recentSharedDocs,
    ownedDocs,
  ] = await Promise.all([
    DocumentModel.countDocuments({ ownerId: userObjectId }),
    ShareModel.distinct('documentId', { ownerId: userObjectId, revokedAt: null }),
    ShareModel.countDocuments({ recipientId: userObjectId, revokedAt: null }),
    ShareModel.countDocuments({ ownerId: userObjectId, revokedAt: null }),
    ShareModel.countDocuments({ ownerId: userObjectId, revokedAt: { $ne: null } }),
    DocumentModel.find({ ownerId: userObjectId })
      .sort({ createdAt: -1 })
      .limit(5)
      .select({ title: 1, originalFilename: 1, mimeType: 1, fileSize: 1, createdAt: 1 })
      .lean(),
    ShareModel.find({ recipientId: userObjectId, revokedAt: null })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    DocumentModel.find({ ownerId: userObjectId }, { _id: 1 }).lean(),
  ]);

  const ownedDocIds = ownedDocs.map((d) => d._id);

  // Hydrate recentSharedWithMe owners and documents
  const sharedOwnerIds = Array.from(
    new Set(recentSharedDocs.map((s) => s.ownerId.toString()))
  ).map((id) => new mongoose.Types.ObjectId(id));
  const sharedDocIds = Array.from(
    new Set(recentSharedDocs.map((s) => s.documentId.toString()))
  ).map((id) => new mongoose.Types.ObjectId(id));

  const [sharedOwners, sharedDocRecords, recentAuditRaw] = await Promise.all([
    sharedOwnerIds.length > 0
      ? UserModel.find({ _id: { $in: sharedOwnerIds } }, { name: 1, email: 1 }).lean()
      : [],
    sharedDocIds.length > 0
      ? DocumentModel.find(
          { _id: { $in: sharedDocIds } },
          { title: 1, originalFilename: 1, mimeType: 1, fileSize: 1, createdAt: 1 }
        ).lean()
      : [],
    AuditLogModel.find({
      $or: [
        { actorId: userObjectId },
        ...(ownedDocIds.length > 0 ? [{ documentId: { $in: ownedDocIds } }] : []),
        { targetUserId: userObjectId },
      ],
    })
      .sort({ seq: -1 })
      .limit(8)
      .lean(),
  ]);

  const ownerMap = new Map(
    sharedOwners.map((o) => [o._id.toString(), { id: o._id.toString(), name: o.name, email: o.email }])
  );
  const docMap = new Map(sharedDocRecords.map((d) => [d._id.toString(), d]));

  const recentAuditEvents = await formatAuditLogs(recentAuditRaw);

  return {
    stats: {
      totalOwnedDocuments,
      documentsSharedWithOthers: distinctSharedDocs.length,
      documentsSharedWithMe: documentsSharedWithMeCount,
      activeSharingPermissions,
      revokedPermissions,
    },
    recentUploads: recentUploads.map((d) => ({
      id: d._id.toString(),
      title: d.title,
      originalFilename: d.originalFilename,
      mimeType: d.mimeType,
      fileSize: d.fileSize,
      createdAt: d.createdAt.toISOString(),
    })),
    recentSharedWithMe: recentSharedDocs
      .filter((s) => docMap.has(s.documentId.toString()) && ownerMap.has(s.ownerId.toString()))
      .map((s) => {
        const doc = docMap.get(s.documentId.toString())!;
        return {
          shareId: s._id.toString(),
          permission: s.permission,
          sharedAt: s.createdAt.toISOString(),
          owner: ownerMap.get(s.ownerId.toString())!,
          document: {
            id: doc._id.toString(),
            title: doc.title,
            originalFilename: doc.originalFilename,
            mimeType: doc.mimeType,
            fileSize: doc.fileSize,
            createdAt: doc.createdAt.toISOString(),
          },
        };
      }),
    recentAuditEvents,
  };
}

export async function getScopedAuditLogs(params: {
  userId: string;
  documentId?: string;
  action?: AuditAction;
  search?: string;
  startDate?: Date;
  endDate?: Date;
}) {
  const userObjectId = new mongoose.Types.ObjectId(params.userId);
  const ownedDocs = await DocumentModel.find({ ownerId: userObjectId }, { _id: 1 }).lean();
  const ownedDocIds = ownedDocs.map((d) => d._id);

  const scopeFilter: Record<string, unknown> = params.documentId
    ? { documentId: new mongoose.Types.ObjectId(params.documentId) }
    : {
        $or: [
          ...(ownedDocIds.length > 0 ? [{ documentId: { $in: ownedDocIds } }] : []),
          {
            actorId: userObjectId,
            action: {
              $in: [
                AuditAction.DOCUMENT_UPLOADED,
                AuditAction.DOCUMENT_SHARED,
                AuditAction.PERMISSION_CHANGED,
                AuditAction.ACCESS_REVOKED,
                AuditAction.DOCUMENT_DELETED,
              ],
            },
          },
        ],
      };

  const conditions: Record<string, unknown>[] = [scopeFilter];
  if (params.action) {
    conditions.push({ action: params.action });
  }
  if (params.startDate || params.endDate) {
    const tsFilter: Record<string, Date> = {};
    if (params.startDate) tsFilter.$gte = params.startDate;
    if (params.endDate) tsFilter.$lte = params.endDate;
    conditions.push({ timestamp: tsFilter });
  }

  const logs = await AuditLogModel.find({ $and: conditions })
    .sort({ seq: -1 })
    .limit(250)
    .lean();

  const formatted = await formatAuditLogs(logs);
  if (!params.search) {
    return formatted;
  }

  const q = params.search.trim().toLowerCase();
  return formatted.filter((item) => {
    const haystack = [
      item.action,
      item.actor?.email,
      item.actor?.name,
      item.document?.title,
      item.document?.originalFilename,
      item.targetUser?.email,
      item.targetUser?.name,
      JSON.stringify(item.metadata),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
