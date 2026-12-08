import mongoose, { ClientSession } from 'mongoose';
import { env } from '../config/env';

let replicaSetSupported = false;

export function isReplicaSetSupported(): boolean {
  return replicaSetSupported;
}

export async function detectReplicaSetSupport(): Promise<boolean> {
  const admin = mongoose.connection.db?.admin();
  if (!admin) {
    replicaSetSupported = false;
    return false;
  }
  try {
    const info = await admin.command({ hello: 1 });
    replicaSetSupported = Boolean(info.setName || info.msg === 'isdbgrid');
  } catch {
    replicaSetSupported = false;
  }
  return replicaSetSupported;
}

export async function connectMongo(uri = env.MONGODB_URI): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    dbName: env.MONGODB_DB_NAME || undefined,
    serverSelectionTimeoutMS: 10000,
  });

  await detectReplicaSetSupport();

  if (!replicaSetSupported && env.NODE_ENV !== 'test') {
    console.warn(
      '[TrustVault Security Warning] MongoDB is not running as a replica set or mongos. Multi-document ACID transactions are disabled; configure MongoDB Atlas or a local replica set.'
    );
  }

  return mongoose;
}

export async function disconnectMongo(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  replicaSetSupported = false;
}

export async function checkMongoHealth(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return false;
  }
  await mongoose.connection.db.admin().command({ ping: 1 });
  return true;
}

function isTransientMongoError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const mongoErr = err as {
    code?: number;
    hasErrorLabel?: (label: string) => boolean;
    errorLabels?: string[];
  };
  if (typeof mongoErr.hasErrorLabel === 'function') {
    if (
      mongoErr.hasErrorLabel('TransientTransactionError') ||
      mongoErr.hasErrorLabel('UnknownTransactionCommitResult')
    ) {
      return true;
    }
  }
  if (Array.isArray(mongoErr.errorLabels)) {
    if (
      mongoErr.errorLabels.includes('TransientTransactionError') ||
      mongoErr.errorLabels.includes('UnknownTransactionCommitResult')
    ) {
      return true;
    }
  }
  // 112 = WriteConflict, 251 = NoSuchTransaction, 11000 = race on unique seq during concurrent appends
  return mongoErr.code === 112 || mongoErr.code === 251;
}

/**
 * Executes a callback inside a MongoDB multi-document ACID transaction when connected
 * to a replica set (MongoDB Atlas / MongoMemoryReplSet), retrying transient WriteConflicts.
 */
export async function runInTransaction<T>(
  work: (session?: ClientSession) => Promise<T>,
  maxAttempts = 12
): Promise<T> {
  if (!replicaSetSupported) {
    return work(undefined);
  }

  let attempt = 0;
  while (true) {
    attempt += 1;
    const session = await mongoose.startSession();
    try {
      let result!: T;
      await session.withTransaction(
        async () => {
          result = await work(session);
        },
        {
          readConcern: { level: 'majority' },
          writeConcern: { w: 'majority' },
          readPreference: 'primary',
        }
      );
      return result;
    } catch (err) {
      if (isTransientMongoError(err) && attempt < maxAttempts) {
        const backoffMs = Math.min(80, 10 * attempt) + Math.floor(Math.random() * 15);
        await new Promise((r) => setTimeout(r, backoffMs));
        continue;
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }
}
