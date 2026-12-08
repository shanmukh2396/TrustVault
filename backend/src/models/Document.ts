import mongoose, { Document as MongooseDoc, Model, Schema } from 'mongoose';

export interface IDocument extends MongooseDoc {
  _id: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  title: string;
  description: string | null;
  originalFilename: string;
  storageKey: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocument>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 160,
    },
    description: {
      type: String,
      default: null,
      maxlength: 1000,
    },
    originalFilename: {
      type: String,
      required: true,
      maxlength: 255,
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    mimeType: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
      min: 1,
    },
    checksum: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, 'Invalid SHA-256 checksum'],
    },
  },
  {
    collection: 'documents',
    timestamps: true,
  }
);

documentSchema.index({ ownerId: 1, createdAt: -1 });

export const DocumentModel: Model<IDocument> =
  mongoose.models.Document || mongoose.model<IDocument>('Document', documentSchema);
