import fs from 'fs/promises';
import path from 'path';
import mongoose, { ClientSession } from 'mongoose';
import { env } from '../config/env';
import { isReplicaSetSupported, runInTransaction } from '../db/mongo';
import {
  AuditAction,
  AuditCounterModel,
  AuditLogModel,
  DocumentModel,
  UserModel,
} from '../models';
import { canonicalJson, hmacSha256Hex, safeEqual, sha256Hex } from '../utils/crypto';

export interface AppendAuditInput {
  actorId: string | null;
  action: AuditAction;
  documentId?: string | null;
  targetUserId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AuditChainVerificationResult {
  valid: boolean;
  totalRecords: number;
  verifiedRecords: number;
  genesisHash: string;
  latestHash: string;
  brokenAtId: string | null;
  brokenAtSeq: string | null;
  reason: string | null;
  checkpointVerified: boolean | null;
  checkpointNote: string;
  verifiedAt: string;
}

// In-process mutex to prevent standalone/in-process races on audit tail
let auditAppendQueue: Promise<unknown> = Promise.resolve();

function serializeAuditAppend<T>(fn: () => Promise<T>): Promise<T> {
  const next = auditAppendQueue.then(fn, fn);
  auditAppendQueue = next.catch(() => undefined);
  return next;
}

function computeRecordHash(
  previousHash: string,
  payload: {
    id: string;
    actorId: string | null;
    action: AuditAction;
    documentId: string | null;
    targetUserId: string | null;
    timestamp: Date;
    metadata: Record<string, unknown>;
  }
): string {
  const canonicalPayload = canonicalJson({
    id: payload.id,
    actorId: payload.actorId,
    action: payload.action,
    documentId: payload.documentId,
    targetUserId: payload.targetUserId,
    timestamp: payload.timestamp.toISOString(),
    metadata: payload.metadata ?? {},
  });
  return sha256Hex(previousHash + canonicalPayload);
}

async function anchorExternalCheckpoint(record: {
  seq: number;
  id: string;
  currentHash: string;
  timestamp: Date;
}): Promise<void> {
  try {
    const checkpointPayload = canonicalJson({
      seq: String(record.seq),
      id: record.id,
      currentHash: record.currentHash,
      timestamp: record.timestamp.toISOString(),
    });
    const signature = hmacSha256Hex(env.AUDIT_CHECKPOINT_SECRET, checkpointPayload);
    const line = JSON.stringify({
      seq: String(record.seq),
      id: record.id,
      currentHash: record.currentHash,
      timestamp: record.timestamp.toISOString(),
      signature,
    });
    await fs.mkdir(path.dirname(env.AUDIT_CHECKPOINT_ABS_FILE), { recursive: true });
    await fs.appendFile(env.AUDIT_CHECKPOINT_ABS_FILE, `${line}\n`, { mode: 0o600 });
  } catch {
    // Supplemental external checkpoint anchoring; DB chain remains primary atomic record.
  }
}

async function insertAuditRecord(
  input: AppendAuditInput,
  session?: ClientSession
): Promise<{
  id: string;
  seq: number;
  currentHash: string;
  timestamp: Date;
}> {
  // Touch AuditCounter inside the transaction first to serialize concurrent writers in MongoDB
  const counter = await AuditCounterModel.findOneAndUpdate(
    { _id: 'audit_seq' },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after', session: session ?? undefined }
  );

  const seq = counter.seq;

  const latest = await AuditLogModel.findOne({}, { currentHash: 1, seq: 1 })
    .sort({ seq: -1 })
    .session(session ?? null)
    .lean();

  const previousHash = latest ? latest.currentHash : env.AUDIT_GENESIS_HASH;
  const auditObjectId = new mongoose.Types.ObjectId();
  const id = auditObjectId.toString();
  const timestamp = new Date(Date.now());
  const metadataObj = input.metadata ?? {};

  const currentHash = computeRecordHash(previousHash, {
    id,
    actorId: input.actorId,
    action: input.action,
    documentId: input.documentId ?? null,
    targetUserId: input.targetUserId ?? null,
    timestamp,
    metadata: metadataObj,
  });

  await AuditLogModel.create(
    [
      {
        _id: auditObjectId,
        seq,
        actorId: input.actorId ? new mongoose.Types.ObjectId(input.actorId) : null,
        action: input.action,
        documentId: input.documentId ? new mongoose.Types.ObjectId(input.documentId) : null,
        targetUserId: input.targetUserId ? new mongoose.Types.ObjectId(input.targetUserId) : null,
        timestamp,
        metadata: metadataObj,
        previousHash,
        currentHash,
      },
    ],
    session ? { session } : undefined
  );

  return {
    id,
    seq,
    currentHash,
    timestamp,
  };
}

/**
 * Appends an immutable audit entry inside the provided MongoDB ClientSession or a new
 * ACID transaction (when running on a replica set). Fail-closed: throws if insertion fails.
 */
export async function appendAuditLog(
  input: AppendAuditInput,
  session?: ClientSession
): Promise<{
  id: string;
  seq: number;
  currentHash: string;
  timestamp: Date;
}> {
  let created: {
    id: string;
    seq: number;
    currentHash: string;
    timestamp: Date;
  };

  if (session) {
    created = await insertAuditRecord(input, session);
  } else if (isReplicaSetSupported()) {
    created = await serializeAuditAppend(() =>
      runInTransaction((txSession) => insertAuditRecord(input, txSession))
    );
  } else {
    created = await serializeAuditAppend(() => insertAuditRecord(input, undefined));
  }

  if (created.seq === 1 || created.seq % 5 === 0) {
    await anchorExternalCheckpoint(created);
  }

  return created;
}

async function verifyLatestExternalCheckpoint(
  recordsBySeq: Map<string, { id: string; currentHash: string; timestamp: Date }>
): Promise<{ verified: boolean | null; note: string }> {
  try {
    const content = await fs.readFile(env.AUDIT_CHECKPOINT_ABS_FILE, 'utf8');
    const lines = content
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      return { verified: null, note: 'No external checkpoints anchored yet.' };
    }
    const lastLine = lines[lines.length - 1];
    const parsed = JSON.parse(lastLine) as {
      seq: string;
      id: string;
      currentHash: string;
      timestamp: string;
      signature: string;
    };

    const checkpointPayload = canonicalJson({
      seq: parsed.seq,
      id: parsed.id,
      currentHash: parsed.currentHash,
      timestamp: parsed.timestamp,
    });
    const expectedSig = hmacSha256Hex(env.AUDIT_CHECKPOINT_SECRET, checkpointPayload);
    if (!safeEqual(expectedSig, parsed.signature)) {
      return { verified: false, note: 'External checkpoint HMAC signature mismatch.' };
    }

    const dbRecord = recordsBySeq.get(parsed.seq);
    if (!dbRecord) {
      return {
        verified: false,
        note: `Anchored checkpoint seq ${parsed.seq} is missing from database (possible truncation).`,
      };
    }
    if (dbRecord.id !== parsed.id || dbRecord.currentHash !== parsed.currentHash) {
      return {
        verified: false,
        note: `Anchored checkpoint seq ${parsed.seq} disagrees with database record (possible DB rewrite).`,
      };
    }

    return {
      verified: true,
      note: `External HMAC checkpoint verified at seq ${parsed.seq}.`,
    };
  } catch (err: unknown) {
    const nodeErr = err as NodeJS.ErrnoException;
    if (nodeErr.code === 'ENOENT') {
      return { verified: null, note: 'No external checkpoint file present in this environment.' };
    }
    return { verified: false, note: 'Failed to validate external checkpoint file.' };
  }
}

/**
 * Verifies the entire audit hash chain from genesis through the latest record.
 */
export async function verifyAuditChain(): Promise<AuditChainVerificationResult> {
  const records = await AuditLogModel.find({})
    .sort({ seq: 1 })
    .lean();

  const genesisHash = env.AUDIT_GENESIS_HASH;
  let expectedPreviousHash = genesisHash;
  let verifiedRecords = 0;

  const recordsBySeq = new Map<string, { id: string; currentHash: string; timestamp: Date }>();

  for (const record of records) {
    const id = record._id.toString();
    const seqStr = String(record.seq);
    const ts = record.timestamp instanceof Date ? record.timestamp : new Date(record.timestamp);

    recordsBySeq.set(seqStr, {
      id,
      currentHash: record.currentHash,
      timestamp: ts,
    });

    if (record.previousHash !== expectedPreviousHash) {
      return {
        valid: false,
        totalRecords: records.length,
        verifiedRecords,
        genesisHash,
        latestHash: expectedPreviousHash,
        brokenAtId: id,
        brokenAtSeq: seqStr,
        reason: `Previous hash mismatch at seq ${seqStr} (expected ${expectedPreviousHash.slice(0, 12)}..., got ${record.previousHash.slice(0, 12)}...).`,
        checkpointVerified: null,
        checkpointNote: 'Skipped checkpoint check because hash chain is broken.',
        verifiedAt: new Date().toISOString(),
      };
    }

    const recomputedHash = computeRecordHash(record.previousHash, {
      id,
      actorId: record.actorId ? record.actorId.toString() : null,
      action: record.action,
      documentId: record.documentId ? record.documentId.toString() : null,
      targetUserId: record.targetUserId ? record.targetUserId.toString() : null,
      timestamp: ts,
      metadata: (record.metadata as Record<string, unknown>) ?? {},
    });

    if (recomputedHash !== record.currentHash) {
      return {
        valid: false,
        totalRecords: records.length,
        verifiedRecords,
        genesisHash,
        latestHash: record.previousHash,
        brokenAtId: id,
        brokenAtSeq: seqStr,
        reason: `Record hash mismatch at seq ${seqStr} (tampered fields or metadata detected).`,
        checkpointVerified: null,
        checkpointNote: 'Skipped checkpoint check because record hash failed.',
        verifiedAt: new Date().toISOString(),
      };
    }

    expectedPreviousHash = record.currentHash;
    verifiedRecords += 1;
  }

  const checkpoint = await verifyLatestExternalCheckpoint(recordsBySeq);
  const chainValid = checkpoint.verified !== false;

  return {
    valid: chainValid,
    totalRecords: records.length,
    verifiedRecords,
    genesisHash,
    latestHash: expectedPreviousHash,
    brokenAtId: null,
    brokenAtSeq: null,
    reason: chainValid ? null : checkpoint.note,
    checkpointVerified: checkpoint.verified,
    checkpointNote: checkpoint.note,
    verifiedAt: new Date().toISOString(),
  };
}

export async function formatAuditLogs(
  logs: Array<{
    _id: mongoose.Types.ObjectId;
    seq: number;
    actorId: mongoose.Types.ObjectId | null;
    action: AuditAction;
    documentId: mongoose.Types.ObjectId | null;
    targetUserId: mongoose.Types.ObjectId | null;
    timestamp: Date;
    metadata: Record<string, unknown>;
    previousHash: string;
    currentHash: string;
  }>
) {
  const userIds = new Set<string>();
  const docIds = new Set<string>();

  for (const l of logs) {
    if (l.actorId) userIds.add(l.actorId.toString());
    if (l.targetUserId) userIds.add(l.targetUserId.toString());
    if (l.documentId) docIds.add(l.documentId.toString());
  }

  const [users, docs] = await Promise.all([
    userIds.size > 0
      ? UserModel.find(
          { _id: { $in: Array.from(userIds).map((id) => new mongoose.Types.ObjectId(id)) } },
          { name: 1, email: 1 }
        ).lean()
      : [],
    docIds.size > 0
      ? DocumentModel.find(
          { _id: { $in: Array.from(docIds).map((id) => new mongoose.Types.ObjectId(id)) } },
          { title: 1, originalFilename: 1 }
        ).lean()
      : [],
  ]);

  const userMap = new Map(
    users.map((u) => [u._id.toString(), { id: u._id.toString(), name: u.name, email: u.email }])
  );
  const docMap = new Map(
    docs.map((d) => [
      d._id.toString(),
      { id: d._id.toString(), title: d.title, originalFilename: d.originalFilename },
    ])
  );

  return logs.map((log) => {
    const meta =
      log.metadata && typeof log.metadata === 'object' && !Array.isArray(log.metadata)
        ? log.metadata
        : {};
    const actorIdStr = log.actorId ? log.actorId.toString() : null;
    const documentIdStr = log.documentId ? log.documentId.toString() : null;
    const targetUserIdStr = log.targetUserId ? log.targetUserId.toString() : null;

    const liveActor = actorIdStr ? userMap.get(actorIdStr) : undefined;
    const liveDoc = documentIdStr ? docMap.get(documentIdStr) : undefined;
    const liveTarget = targetUserIdStr ? userMap.get(targetUserIdStr) : undefined;

    return {
      id: log._id.toString(),
      seq: String(log.seq),
      actorId: actorIdStr,
      actor: liveActor
        ? liveActor
        : meta.actorEmail
          ? {
              id: actorIdStr,
              name: (meta.actorName as string) || 'Deleted/System',
              email: meta.actorEmail as string,
            }
          : null,
      action: log.action,
      documentId: documentIdStr,
      document: liveDoc
        ? liveDoc
        : meta.documentTitle
          ? {
              id: documentIdStr,
              title: meta.documentTitle as string,
              originalFilename: (meta.originalFilename as string) || '[deleted]',
            }
          : null,
      targetUserId: targetUserIdStr,
      targetUser: liveTarget
        ? liveTarget
        : meta.targetUserEmail
          ? {
              id: targetUserIdStr,
              name: (meta.targetUserName as string) || 'User',
              email: meta.targetUserEmail as string,
            }
          : null,
      timestamp:
        log.timestamp instanceof Date
          ? log.timestamp.toISOString()
          : new Date(log.timestamp).toISOString(),
      metadata: meta,
      previousHash: log.previousHash,
      currentHash: log.currentHash,
    };
  });
}
