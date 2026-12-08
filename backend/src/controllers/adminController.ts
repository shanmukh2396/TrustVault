import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  AuditAction,
  AuditLogModel,
  DocumentModel,
  ShareModel,
  UserModel,
} from '../models';
import { appendAuditLog, formatAuditLogs } from '../services/auditService';
import { auditQuerySchema } from '../validators/schemas';

export async function listUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const users = await UserModel.find({})
      .sort({ createdAt: -1 })
      .select({ name: 1, email: 1, role: 1, createdAt: 1, updatedAt: 1 })
      .lean();

    const [docCounts, grantedCounts, receivedCounts] = await Promise.all([
      DocumentModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $group: { _id: '$ownerId', count: { $sum: 1 } } },
      ]),
      ShareModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $group: { _id: '$ownerId', count: { $sum: 1 } } },
      ]),
      ShareModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $group: { _id: '$recipientId', count: { $sum: 1 } } },
      ]),
    ]);

    const docCountMap = new Map(docCounts.map((c) => [c._id.toString(), c.count]));
    const grantedMap = new Map(grantedCounts.map((c) => [c._id.toString(), c.count]));
    const receivedMap = new Map(receivedCounts.map((c) => [c._id.toString(), c.count]));

    await appendAuditLog({
      actorId: req.user!.id,
      action: AuditAction.ADMIN_ACTION,
      metadata: {
        actorEmail: req.user!.email,
        actorName: req.user!.name,
        operation: 'ADMIN_VIEW_USERS',
        resultCount: users.length,
        ip: req.ip,
        userAgent: req.get('user-agent'),
      },
    });

    res.status(200).json({
      users: users.map((u) => {
        const uid = u._id.toString();
        return {
          id: uid,
          name: u.name,
          email: u.email,
          role: u.role,
          createdAt: u.createdAt.toISOString(),
          updatedAt: u.updatedAt.toISOString(),
          counts: {
            ownedDocuments: docCountMap.get(uid) ?? 0,
            grantedShares: grantedMap.get(uid) ?? 0,
            receivedShares: receivedMap.get(uid) ?? 0,
          },
        };
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function listDocumentsMetadata(req: Request, res: Response, next: NextFunction) {
  try {
    const documents = await DocumentModel.find({})
      .sort({ createdAt: -1 })
      .select({
        ownerId: 1,
        title: 1,
        originalFilename: 1,
        mimeType: 1,
        fileSize: 1,
        checksum: 1,
        createdAt: 1,
        updatedAt: 1,
      })
      .lean();

    const docIds = documents.map((d) => d._id);
    const shares =
      docIds.length > 0
        ? await ShareModel.find({ documentId: { $in: docIds } }).lean()
        : [];

    const userIds = new Set<string>();
    for (const d of documents) userIds.add(d.ownerId.toString());
    for (const s of shares) userIds.add(s.recipientId.toString());

    const users =
      userIds.size > 0
        ? await UserModel.find(
            { _id: { $in: Array.from(userIds).map((id) => new mongoose.Types.ObjectId(id)) } },
            { name: 1, email: 1 }
          ).lean()
        : [];
    const userMap = new Map(
      users.map((u) => [u._id.toString(), { id: u._id.toString(), name: u.name, email: u.email }])
    );

    const sharesByDoc = new Map<string, typeof shares>();
    for (const s of shares) {
      const k = s.documentId.toString();
      const arr = sharesByDoc.get(k) ?? [];
      arr.push(s);
      sharesByDoc.set(k, arr);
    }

    await appendAuditLog({
      actorId: req.user!.id,
      action: AuditAction.ADMIN_ACTION,
      metadata: {
        actorEmail: req.user!.email,
        actorName: req.user!.name,
        operation: 'ADMIN_VIEW_DOCUMENTS_METADATA',
        resultCount: documents.length,
        ip: req.ip,
        userAgent: req.get('user-agent'),
      },
    });

    res.status(200).json({
      documents: documents.map((d) => {
        const docId = d._id.toString();
        const docShares = sharesByDoc.get(docId) ?? [];
        return {
          id: docId,
          ownerId: d.ownerId.toString(),
          owner: userMap.get(d.ownerId.toString()) ?? {
            id: d.ownerId.toString(),
            name: 'Unknown',
            email: '[unknown]',
          },
          title: d.title,
          originalFilename: d.originalFilename,
          mimeType: d.mimeType,
          fileSize: d.fileSize,
          checksum: d.checksum,
          createdAt: d.createdAt.toISOString(),
          updatedAt: d.updatedAt.toISOString(),
          shares: docShares.map((s) => ({
            id: s._id.toString(),
            permission: s.permission,
            recipient: userMap.get(s.recipientId.toString()) ?? {
              id: s.recipientId.toString(),
              name: 'Unknown',
              email: '[unknown]',
            },
            createdAt: s.createdAt.toISOString(),
            revokedAt: s.revokedAt ? s.revokedAt.toISOString() : null,
            active: s.revokedAt === null,
          })),
        };
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function listAllAuditLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const query = auditQuerySchema.parse(req.query);

    const filter: Record<string, unknown> = {};
    if (query.action) {
      filter.action = query.action;
    }
    if (query.documentId) {
      filter.documentId = new mongoose.Types.ObjectId(query.documentId);
    }
    if (query.startDate || query.endDate) {
      const ts: Record<string, Date> = {};
      if (query.startDate) ts.$gte = new Date(query.startDate);
      if (query.endDate) ts.$lte = new Date(query.endDate);
      filter.timestamp = ts;
    }

    const logs = await AuditLogModel.find(filter)
      .sort({ seq: -1 })
      .limit(300)
      .lean();

    const formatted = await formatAuditLogs(logs);
    const filtered = query.search
      ? formatted.filter((item) => {
          const q = query.search!.toLowerCase();
          return [
            item.action,
            item.actor?.email,
            item.actor?.name,
            item.document?.title,
            item.targetUser?.email,
            JSON.stringify(item.metadata),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q);
        })
      : formatted;

    const deniedAttemptsCount = await AuditLogModel.countDocuments({
      action: AuditAction.ACCESS_DENIED,
    });

    await appendAuditLog({
      actorId: req.user!.id,
      action: AuditAction.ADMIN_ACTION,
      metadata: {
        actorEmail: req.user!.email,
        actorName: req.user!.name,
        operation: 'ADMIN_VIEW_AUDIT_LOGS',
        resultCount: filtered.length,
        ip: req.ip,
        userAgent: req.get('user-agent'),
      },
    });

    res.status(200).json({
      logs: filtered,
      deniedAttemptsCount,
    });
  } catch (err) {
    next(err);
  }
}
