import mongoose, { Document as MongooseDoc, Model, Schema } from 'mongoose';

export enum AuditAction {
  USER_REGISTERED = 'USER_REGISTERED',
  LOGIN_SUCCESS = 'LOGIN_SUCCESS',
  LOGIN_FAILED = 'LOGIN_FAILED',
  LOGOUT = 'LOGOUT',
  DOCUMENT_UPLOADED = 'DOCUMENT_UPLOADED',
  DOCUMENT_VIEWED = 'DOCUMENT_VIEWED',
  DOCUMENT_DOWNLOADED = 'DOCUMENT_DOWNLOADED',
  DOCUMENT_SHARED = 'DOCUMENT_SHARED',
  PERMISSION_CHANGED = 'PERMISSION_CHANGED',
  ACCESS_REVOKED = 'ACCESS_REVOKED',
  ACCESS_DENIED = 'ACCESS_DENIED',
  DOCUMENT_DELETED = 'DOCUMENT_DELETED',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  ADMIN_ACTION = 'ADMIN_ACTION',
}

export interface IAuditCounter {
  _id: string;
  seq: number;
}

const auditCounterSchema = new Schema<IAuditCounter>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  {
    collection: 'audit_counters',
    versionKey: false,
  }
);

export const AuditCounterModel: Model<IAuditCounter> =
  mongoose.models.AuditCounter ||
  mongoose.model<IAuditCounter>('AuditCounter', auditCounterSchema);

export interface IAuditLog extends MongooseDoc {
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
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    seq: {
      type: Number,
      required: true,
      unique: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    action: {
      type: String,
      enum: Object.values(AuditAction),
      required: true,
      index: true,
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
      index: true,
    },
    targetUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },
    previousHash: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, 'Invalid SHA-256 previousHash'],
    },
    currentHash: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, 'Invalid SHA-256 currentHash'],
    },
  },
  {
    collection: 'audit_logs',
    timestamps: false,
    versionKey: false,
  }
);

auditLogSchema.index({ seq: -1 });
auditLogSchema.index({ actorId: 1, seq: -1 });
auditLogSchema.index({ documentId: 1, seq: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });

function blockAuditMutation(this: unknown) {
  throw new Error('audit_logs is strictly append-only; UPDATE and DELETE operations are prohibited.');
}

// Enforce append-only semantics at the Mongoose ODM layer
auditLogSchema.pre('updateOne', blockAuditMutation);
auditLogSchema.pre('updateMany', blockAuditMutation);
auditLogSchema.pre('findOneAndUpdate', blockAuditMutation);
auditLogSchema.pre('replaceOne', blockAuditMutation);
auditLogSchema.pre('deleteOne', { document: false, query: true }, blockAuditMutation);
auditLogSchema.pre('deleteOne', { document: true, query: false }, blockAuditMutation);
auditLogSchema.pre('deleteMany', blockAuditMutation);
auditLogSchema.pre('findOneAndDelete', blockAuditMutation);

export const AuditLogModel: Model<IAuditLog> =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
