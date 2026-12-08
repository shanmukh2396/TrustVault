import mongoose from 'mongoose';
import { runInTransaction } from '../db/mongo';
import { AuditAction, DocumentModel, ShareModel, UserModel } from '../models';
import { sha256Hex } from '../utils/crypto';
import { validateUploadedFile } from '../utils/fileSignature';
import { appendAuditLog } from './auditService';
import { authorizeDocumentAccess, recordAccessDenied } from './authorizationService';
import { RequestContextMeta } from './authService';
import {
  deletePrivateObject,
  generateStorageKey,
  getPrivateObject,
  putPrivateObject,
} from './storageService';

export class ServiceError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'ServiceError';
    this.statusCode = statusCode;
  }
}

function serializeDocumentPublic(doc: {
  _id: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  title: string;
  description: string | null;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    title: doc.title,
    description: doc.description,
    originalFilename: doc.originalFilename,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    checksum: doc.checksum,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function uploadDocument(params: {
  user: { id: string; email: string; name: string };
  title: string;
  description?: string;
  file: Express.Multer.File;
  meta: RequestContextMeta;
}) {
  const validated = validateUploadedFile(
    params.file.buffer,
    params.file.originalname,
    params.file.mimetype
  );

  const checksum = sha256Hex(params.file.buffer);
  const storageKey = generateStorageKey();
  const documentObjectId = new mongoose.Types.ObjectId();

  await putPrivateObject(storageKey, params.file.buffer, validated.canonicalMimeType);

  try {
    const doc = await runInTransaction(async (session) => {
      const [created] = await DocumentModel.create(
        [
          {
            _id: documentObjectId,
            ownerId: new mongoose.Types.ObjectId(params.user.id),
            title: params.title.trim(),
            description: params.description?.trim() || null,
            originalFilename: validated.sanitizedOriginalName,
            storageKey,
            mimeType: validated.canonicalMimeType,
            fileSize: params.file.buffer.length,
            checksum,
          },
        ],
        session ? { session } : undefined
      );

      await appendAuditLog(
        {
          actorId: params.user.id,
          action: AuditAction.DOCUMENT_UPLOADED,
          documentId: created._id.toString(),
          metadata: {
            actorEmail: params.user.email,
            actorName: params.user.name,
            documentTitle: created.title,
            originalFilename: created.originalFilename,
            mimeType: created.mimeType,
            fileSize: created.fileSize,
            checksum: created.checksum,
            ip: params.meta.ip,
            userAgent: params.meta.userAgent,
          },
        },
        session
      );

      return created;
    });

    return serializeDocumentPublic(doc);
  } catch (err) {
    await deletePrivateObject(storageKey).catch(() => undefined);
    throw err;
  }
}

export async function listOwnedDocuments(userId: string) {
  const ownerObjectId = new mongoose.Types.ObjectId(userId);
  const docs = await DocumentModel.find({ ownerId: ownerObjectId })
    .sort({ createdAt: -1 })
    .lean();

  if (docs.length === 0) {
    return [];
  }

  const docIds = docs.map((d) => d._id);
  const shares = await ShareModel.find(
    { documentId: { $in: docIds } },
    { documentId: 1, revokedAt: 1 }
  ).lean();

  const countsByDoc = new Map<string, { active: number; revoked: number }>();
  for (const s of shares) {
    const key = s.documentId.toString();
    const cur = countsByDoc.get(key) ?? { active: 0, revoked: 0 };
    if (s.revokedAt === null) {
      cur.active += 1;
    } else {
      cur.revoked += 1;
    }
    countsByDoc.set(key, cur);
  }

  return docs.map((doc) => {
    const counts = countsByDoc.get(doc._id.toString()) ?? { active: 0, revoked: 0 };
    return {
      ...serializeDocumentPublic(doc),
      activeRecipientCount: counts.active,
      revokedRecipientCount: counts.revoked,
      sharingStatus: counts.active > 0 ? 'SHARED' : 'PRIVATE',
    };
  });
}

export async function listSharedWithMe(userId: string) {
  const recipientObjectId = new mongoose.Types.ObjectId(userId);
  const shares = await ShareModel.find({
    recipientId: recipientObjectId,
    revokedAt: null,
  })
    .sort({ createdAt: -1 })
    .lean();

  if (shares.length === 0) {
    return [];
  }

  const ownerIds = Array.from(new Set(shares.map((s) => s.ownerId.toString()))).map(
    (id) => new mongoose.Types.ObjectId(id)
  );
  const docIds = Array.from(new Set(shares.map((s) => s.documentId.toString()))).map(
    (id) => new mongoose.Types.ObjectId(id)
  );

  const [owners, docs] = await Promise.all([
    UserModel.find({ _id: { $in: ownerIds } }, { name: 1, email: 1 }).lean(),
    DocumentModel.find({ _id: { $in: docIds } }).lean(),
  ]);

  const ownerMap = new Map(
    owners.map((o) => [o._id.toString(), { id: o._id.toString(), name: o.name, email: o.email }])
  );
  const docMap = new Map(docs.map((d) => [d._id.toString(), d]));

  return shares
    .filter((s) => docMap.has(s.documentId.toString()) && ownerMap.has(s.ownerId.toString()))
    .map((share) => {
      const doc = docMap.get(share.documentId.toString())!;
      const owner = ownerMap.get(share.ownerId.toString())!;
      return {
        shareId: share._id.toString(),
        permission: share.permission,
        sharedAt: share.createdAt.toISOString(),
        updatedAt: share.updatedAt.toISOString(),
        status: 'ACTIVE' as const,
        owner,
        document: serializeDocumentPublic(doc),
      };
    });
}

export async function getDocumentDetails(
  user: { id: string; email: string },
  documentId: string,
  meta: RequestContextMeta
) {
  const decision = await authorizeDocumentAccess(user.id, documentId, 'VIEW');
  if (!decision.allowed || !decision.document) {
    await recordAccessDenied({
      actorId: user.id,
      actorEmail: user.email,
      documentId,
      documentExists: Boolean(decision.document),
      documentTitle: decision.document?.title,
      action: 'VIEW',
      reason: decision.reason ?? 'Access denied',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new ServiceError('Access denied', 403);
  }

  const doc = decision.document;
  const owner = await UserModel.findById(doc.ownerId, { name: 1, email: 1 }).lean();

  const activeRecipientCount =
    decision.accessLevel === 'OWNER'
      ? await ShareModel.countDocuments({ documentId: doc._id, revokedAt: null })
      : undefined;

  return {
    ...serializeDocumentPublic(doc),
    accessLevel: decision.accessLevel,
    owner: owner
      ? { id: owner._id.toString(), name: owner.name, email: owner.email }
      : null,
    activeRecipientCount,
  };
}

export async function streamDocumentForView(
  user: { id: string; email: string; name: string },
  documentId: string,
  meta: RequestContextMeta
) {
  const decision = await authorizeDocumentAccess(user.id, documentId, 'VIEW');
  if (!decision.allowed || !decision.document) {
    await recordAccessDenied({
      actorId: user.id,
      actorEmail: user.email,
      documentId,
      documentExists: Boolean(decision.document),
      documentTitle: decision.document?.title,
      action: 'VIEW',
      reason: decision.reason ?? 'Access denied',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new ServiceError('Access denied', 403);
  }

  const doc = decision.document;
  const fileBuffer = await getPrivateObject(doc.storageKey);

  await appendAuditLog({
    actorId: user.id,
    action: AuditAction.DOCUMENT_VIEWED,
    documentId: doc._id.toString(),
    metadata: {
      actorEmail: user.email,
      actorName: user.name,
      documentTitle: doc.title,
      originalFilename: doc.originalFilename,
      accessLevel: decision.accessLevel,
      ip: meta.ip,
      userAgent: meta.userAgent,
    },
  });

  return {
    buffer: fileBuffer,
    mimeType: doc.mimeType,
    originalFilename: doc.originalFilename,
    title: doc.title,
    accessLevel: decision.accessLevel,
  };
}

export async function streamDocumentForDownload(
  user: { id: string; email: string; name: string },
  documentId: string,
  meta: RequestContextMeta
) {
  const decision = await authorizeDocumentAccess(user.id, documentId, 'DOWNLOAD');
  if (!decision.allowed || !decision.document) {
    await recordAccessDenied({
      actorId: user.id,
      actorEmail: user.email,
      documentId,
      documentExists: Boolean(decision.document),
      documentTitle: decision.document?.title,
      action: 'DOWNLOAD',
      reason: decision.reason ?? 'Access denied',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new ServiceError(decision.reason ?? 'Access denied', 403);
  }

  const doc = decision.document;
  const fileBuffer = await getPrivateObject(doc.storageKey);

  await appendAuditLog({
    actorId: user.id,
    action: AuditAction.DOCUMENT_DOWNLOADED,
    documentId: doc._id.toString(),
    metadata: {
      actorEmail: user.email,
      actorName: user.name,
      documentTitle: doc.title,
      originalFilename: doc.originalFilename,
      accessLevel: decision.accessLevel,
      ip: meta.ip,
      userAgent: meta.userAgent,
    },
  });

  return {
    buffer: fileBuffer,
    mimeType: doc.mimeType,
    originalFilename: doc.originalFilename,
  };
}

export async function deleteDocument(
  user: { id: string; email: string; name: string },
  documentId: string,
  meta: RequestContextMeta
) {
  const decision = await authorizeDocumentAccess(user.id, documentId, 'DELETE');
  if (!decision.allowed || !decision.document) {
    await recordAccessDenied({
      actorId: user.id,
      actorEmail: user.email,
      documentId,
      documentExists: Boolean(decision.document),
      documentTitle: decision.document?.title,
      action: 'DELETE',
      reason: decision.reason ?? 'Access denied',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new ServiceError('Access denied', 403);
  }

  const doc = decision.document;

  await runInTransaction(async (session) => {
    await ShareModel.deleteMany(
      { documentId: doc._id },
      session ? { session } : undefined
    );
    await DocumentModel.deleteOne(
      { _id: doc._id },
      session ? { session } : undefined
    );

    await appendAuditLog(
      {
        actorId: user.id,
        action: AuditAction.DOCUMENT_DELETED,
        documentId: doc._id.toString(),
        metadata: {
          actorEmail: user.email,
          actorName: user.name,
          documentTitle: doc.title,
          originalFilename: doc.originalFilename,
          checksum: doc.checksum,
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      },
      session
    );
  });

  await deletePrivateObject(doc.storageKey);

  return { deleted: true, documentId: doc._id.toString() };
}
