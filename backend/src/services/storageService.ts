import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { env } from '../config/env';

let s3Client: S3Client | null = null;

function getS3Client(): S3Client {
  if (!s3Client) {
    s3Client = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT || undefined,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials:
        env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
          ? {
              accessKeyId: env.S3_ACCESS_KEY_ID,
              secretAccessKey: env.S3_SECRET_ACCESS_KEY,
            }
          : undefined,
    });
  }
  return s3Client;
}

/**
 * Generates an opaque randomized storage key completely independent of original filename.
 */
export function generateStorageKey(): string {
  return `vault/${crypto.randomUUID()}.bin`;
}

function resolveSafeLocalPath(storageKey: string): string {
  if (!/^vault\/[0-9a-f-]{36}\.bin$/i.test(storageKey)) {
    throw new Error('Invalid storage key format');
  }
  const baseDir = env.LOCAL_STORAGE_ABS_DIR;
  const resolved = path.resolve(baseDir, storageKey);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Path traversal attempt rejected');
  }
  return resolved;
}

export async function putPrivateObject(
  storageKey: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  if (env.STORAGE_DRIVER === 's3') {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET!,
        Key: storageKey,
        Body: buffer,
        ContentType: contentType,
      })
    );
    return;
  }

  const targetPath = resolveSafeLocalPath(storageKey);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, buffer, { mode: 0o600 });
}

export async function getPrivateObject(storageKey: string): Promise<Buffer> {
  if (env.STORAGE_DRIVER === 's3') {
    const client = getS3Client();
    const response = await client.send(
      new GetObjectCommand({
        Bucket: env.S3_BUCKET!,
        Key: storageKey,
      })
    );
    if (!response.Body) {
      throw new Error('Object body missing from private storage');
    }
    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  const targetPath = resolveSafeLocalPath(storageKey);
  return fs.readFile(targetPath);
}

export async function deletePrivateObject(storageKey: string): Promise<void> {
  if (env.STORAGE_DRIVER === 's3') {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: env.S3_BUCKET!,
        Key: storageKey,
      })
    );
    return;
  }

  const targetPath = resolveSafeLocalPath(storageKey);
  try {
    await fs.unlink(targetPath);
  } catch (err: unknown) {
    const nodeErr = err as NodeJS.ErrnoException;
    if (nodeErr.code !== 'ENOENT') {
      throw err;
    }
  }
}
