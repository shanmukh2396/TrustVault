import fs from 'fs/promises';
import { createApp } from './app';
import { env } from './config/env';
import { connectMongo, disconnectMongo, isReplicaSetSupported } from './db/mongo';
import { ensureCollectionsAndIndexes } from './models';

function sanitizeErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.replace(/\/\/[^@\s]+@/g, '//***:***@');
}

async function bootstrap() {
  if (env.STORAGE_DRIVER === 'local') {
    await fs.mkdir(env.LOCAL_STORAGE_ABS_DIR, { recursive: true });
  }

  await connectMongo();
  await ensureCollectionsAndIndexes();
  console.log(
    `MongoDB connected (db=${env.MONGODB_DB_NAME}, replicaSet=${isReplicaSetSupported()})`
  );

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(
      `TrustVault API listening on port ${env.PORT} (${env.NODE_ENV}, storage=${env.STORAGE_DRIVER})`
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}. Shutting down TrustVault API gracefully...`);
    server.close(async () => {
      await disconnectMongo();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Failed to start TrustVault API:', sanitizeErrorMessage(err));
  process.exit(1);
});
