import mongoose, { Document as MongooseDoc, Model, Schema } from 'mongoose';

export enum SharePermission {
  VIEW = 'VIEW',
  DOWNLOAD = 'DOWNLOAD',
}

export interface IShare extends MongooseDoc {
  _id: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  recipientId: mongoose.Types.ObjectId;
  permission: SharePermission;
  createdAt: Date;
  updatedAt: Date;
  revokedAt: Date | null;
}

const shareSchema = new Schema<IShare>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    permission: {
      type: String,
      enum: Object.values(SharePermission),
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'shares',
    timestamps: true,
  }
);

// Partial unique index: at most one active (revokedAt === null) share per (documentId, recipientId)
shareSchema.index(
  { documentId: 1, recipientId: 1 },
  {
    unique: true,
    partialFilterExpression: { revokedAt: null },
  }
);

shareSchema.index({ recipientId: 1, revokedAt: 1, createdAt: -1 });
shareSchema.index({ ownerId: 1, revokedAt: 1 });

export const ShareModel: Model<IShare> =
  mongoose.models.Share || mongoose.model<IShare>('Share', shareSchema);
