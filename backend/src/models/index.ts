import { AuditCounterModel, AuditLogModel } from './AuditLog';
import { DocumentModel } from './Document';
import { SessionModel } from './Session';
import { ShareModel } from './Share';
import { UserModel } from './User';

export { AuditAction, AuditCounterModel, AuditLogModel } from './AuditLog';
export { DocumentModel } from './Document';
export { SessionModel } from './Session';
export { ShareModel, SharePermission } from './Share';
export { UserModel, UserRole } from './User';

/**
 * Ensures collections and indexes exist prior to executing MongoDB multi-document transactions.
 * MongoDB does not allow creating collections or indexes inside a transaction.
 */
export async function ensureCollectionsAndIndexes(): Promise<void> {
  await Promise.all([
    UserModel.createCollection().catch(() => undefined),
    SessionModel.createCollection().catch(() => undefined),
    DocumentModel.createCollection().catch(() => undefined),
    ShareModel.createCollection().catch(() => undefined),
    AuditLogModel.createCollection().catch(() => undefined),
    AuditCounterModel.createCollection().catch(() => undefined),
  ]);

  await Promise.all([
    UserModel.syncIndexes(),
    SessionModel.syncIndexes(),
    DocumentModel.syncIndexes(),
    ShareModel.syncIndexes(),
    AuditLogModel.syncIndexes(),
  ]);

  // Seed singleton audit sequence counter so concurrent transactions contend on an existing document
  await AuditCounterModel.updateOne(
    { _id: 'audit_seq' },
    { $setOnInsert: { seq: 0 } },
    { upsert: true }
  );
}
