import argon2 from 'argon2';
import dotenv from 'dotenv';
import { connectMongo, disconnectMongo, runInTransaction } from './mongo';
import {
  AuditAction,
  ensureCollectionsAndIndexes,
  UserModel,
  UserRole,
} from '../models';
import { appendAuditLog } from '../services/auditService';

dotenv.config();

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEV_SEED !== 'true') {
    throw new Error('Development seed script must not run in production without ALLOW_DEV_SEED=true.');
  }

  await connectMongo();
  await ensureCollectionsAndIndexes();

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@trustvault.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AdminVault!2026';

  const existingAdmin = await UserModel.findOne({ email: adminEmail }).lean();
  if (!existingAdmin) {
    const passwordHash = await argon2.hash(adminPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    await runInTransaction(async (session) => {
      const [admin] = await UserModel.create(
        [
          {
            name: 'Security Administrator',
            email: adminEmail,
            passwordHash,
            role: UserRole.ADMIN,
          },
        ],
        session ? { session } : undefined
      );

      await appendAuditLog(
        {
          actorId: admin._id.toString(),
          action: AuditAction.USER_REGISTERED,
          metadata: {
            actorEmail: admin.email,
            actorName: admin.name,
            seeded: true,
            role: UserRole.ADMIN,
          },
        },
        session
      );
    });
    console.log(`Seeded development admin user: ${adminEmail}`);
  } else {
    console.log(`Admin user already exists: ${adminEmail}`);
  }
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectMongo();
  });
