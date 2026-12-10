import argon2 from 'argon2';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { runInTransaction } from '../db/mongo';
import { AuditAction, SessionModel, UserModel, UserRole } from '../models';
import { generateSecureToken, sha256Hex } from '../utils/crypto';
import { appendAuditLog } from './auditService';

export class AuthError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'AuthError';
    this.statusCode = statusCode;
  }
}

export interface RequestContextMeta {
  ip?: string;
  userAgent?: string;
}

const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
};

function computeSessionExpiry(): Date {
  return new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
}

export async function registerUser(
  input: { name: string; email: string; password: string },
  meta: RequestContextMeta
) {
  const normalizedEmail = input.email.trim().toLowerCase();

  const existing = await UserModel.findOne({ email: normalizedEmail }, { _id: 1 }).lean();
  if (existing) {
    throw new AuthError('An account with this email address already exists.', 409);
  }

  const passwordHash = await argon2.hash(input.password, ARGON2_OPTIONS);
  const rawSessionToken = generateSecureToken(32);
  const sessionTokenHash = sha256Hex(rawSessionToken);
  const csrfToken = generateSecureToken(32);
  const expiresAt = computeSessionExpiry();

  const result = await runInTransaction(async (session) => {
    const userId = new mongoose.Types.ObjectId();
    const [createdUser] = await UserModel.create(
      [
        {
          _id: userId,
          name: input.name.trim(),
          email: normalizedEmail,
          passwordHash,
          role: UserRole.USER,
        },
      ],
      session ? { session } : undefined
    );

    const [createdSession] = await SessionModel.create(
      [
        {
          userId: createdUser._id,
          sessionTokenHash,
          csrfToken,
          expiresAt,
        },
      ],
      session ? { session } : undefined
    );

    await appendAuditLog(
      {
        actorId: createdUser._id.toString(),
        action: AuditAction.USER_REGISTERED,
        metadata: {
          actorEmail: createdUser.email,
          actorName: createdUser.name,
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      },
      session
    );

    return {
      user: {
        id: createdUser._id.toString(),
        name: createdUser.name,
        email: createdUser.email,
        role: createdUser.role,
        createdAt: createdUser.createdAt,
      },
      session: {
        id: createdSession._id.toString(),
        expiresAt: createdSession.expiresAt,
        csrfToken: createdSession.csrfToken,
      },
    };
  });

  return {
    user: result.user,
    rawSessionToken,
    csrfToken: result.session.csrfToken,
    expiresAt: result.session.expiresAt,
  };
}

// Precomputed dummy hash to equalize timing when email does not exist
const DUMMY_ARGON2_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$c29tZXNhbHRmb3J0aW1pbmc$1eP0Z3oE3L8t2v3f0cX9X8a9v0q1w2e3r4t5y6u7i8o';

export async function loginUser(
  input: {
    email: string;
    password: string;
    existingSessionToken?: string;
  },
  meta: RequestContextMeta
) {
  const normalizedEmail = input.email.trim().toLowerCase();

  const user = await UserModel.findOne({ email: normalizedEmail }).select('+passwordHash');

  let passwordMatches = false;
  if (user) {
    passwordMatches = await argon2.verify(user.passwordHash, input.password);
  } else {
    try {
      await argon2.verify(DUMMY_ARGON2_HASH, input.password);
    } catch {
      // Ignore dummy verification errors
    }
  }

  if (!user || !passwordMatches) {
    await appendAuditLog({
      actorId: user ? user._id.toString() : null,
      action: AuditAction.LOGIN_FAILED,
      metadata: {
        attemptedEmail: normalizedEmail,
        actorEmail: user?.email ?? normalizedEmail,
        reason: 'Invalid email or password',
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });
    throw new AuthError('Invalid email or password.', 401);
  }

  // Regenerate session identifier on login (invalidating any prior session token supplied)
  const rawSessionToken = generateSecureToken(32);
  const sessionTokenHash = sha256Hex(rawSessionToken);
  const csrfToken = generateSecureToken(32);
  const expiresAt = computeSessionExpiry();

  const createdSession = await runInTransaction(async (session) => {
    if (input.existingSessionToken) {
      const oldHash = sha256Hex(input.existingSessionToken);
      await SessionModel.deleteMany({ sessionTokenHash: oldHash }, session ? { session } : undefined);
    }

    await SessionModel.deleteMany(
      {
        userId: user._id,
        expiresAt: { $lt: new Date() },
      },
      session ? { session } : undefined
    );

    const [newSession] = await SessionModel.create(
      [
        {
          userId: user._id,
          sessionTokenHash,
          csrfToken,
          expiresAt,
        },
      ],
      session ? { session } : undefined
    );

    await appendAuditLog(
      {
        actorId: user._id.toString(),
        action: AuditAction.LOGIN_SUCCESS,
        metadata: {
          actorEmail: user.email,
          actorName: user.name,
          sessionId: newSession._id.toString(),
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      },
      session
    );

    return newSession;
  });

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    },
    rawSessionToken,
    csrfToken: createdSession.csrfToken,
    expiresAt: createdSession.expiresAt,
  };
}

export async function logoutUser(
  sessionId: string,
  user: { id: string; email: string; name: string },
  meta: RequestContextMeta
) {
  await runInTransaction(async (session) => {
    await SessionModel.deleteMany(
      { _id: new mongoose.Types.ObjectId(sessionId) },
      session ? { session } : undefined
    );

    await appendAuditLog(
      {
        actorId: user.id,
        action: AuditAction.LOGOUT,
        metadata: {
          actorEmail: user.email,
          actorName: user.name,
          sessionId,
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      },
      session
    );
  });
}

export async function updateUserProfile(
  userId: string,
  input: { name: string }
) {
  const updated = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { name: input.name.trim() } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!updated) {
    throw new AuthError('User not found.', 404);
  }
  return {
    id: updated._id.toString(),
    name: updated.name,
    email: updated.email,
    role: updated.role,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

export async function changeUserPassword(
  userId: string,
  currentSessionId: string,
  input: { currentPassword: string; newPassword: string },
  meta: RequestContextMeta
) {
  const user = await UserModel.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AuthError('Authentication required.', 401);
  }

  const currentMatches = await argon2.verify(user.passwordHash, input.currentPassword);
  if (!currentMatches) {
    throw new AuthError('Current password is incorrect.', 401);
  }

  if (input.currentPassword === input.newPassword) {
    throw new AuthError('New password must be different from your current password.', 400);
  }

  const newPasswordHash = await argon2.hash(input.newPassword, ARGON2_OPTIONS);
  const rawSessionToken = generateSecureToken(32);
  const sessionTokenHash = sha256Hex(rawSessionToken);
  const csrfToken = generateSecureToken(32);
  const expiresAt = computeSessionExpiry();
  const currentSessionObjectId = new mongoose.Types.ObjectId(currentSessionId);

  await runInTransaction(async (session) => {
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { passwordHash: newPasswordHash } },
      session ? { session } : undefined
    );

    // Revoke all other active sessions for this user
    const revokeResult = await SessionModel.deleteMany(
      {
        userId: user._id,
        _id: { $ne: currentSessionObjectId },
      },
      session ? { session } : undefined
    );

    // Rotate the current session token and CSRF token while keeping this session active
    await SessionModel.updateOne(
      { _id: currentSessionObjectId, userId: user._id },
      {
        $set: {
          sessionTokenHash,
          csrfToken,
          expiresAt,
        },
      },
      session ? { session } : undefined
    );

    await appendAuditLog(
      {
        actorId: user._id.toString(),
        action: AuditAction.PASSWORD_CHANGED,
        metadata: {
          actorEmail: user.email,
          actorName: user.name,
          sessionId: currentSessionId,
          revokedOtherSessionsCount: revokeResult.deletedCount ?? 0,
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      },
      session
    );
  });

  return {
    rawSessionToken,
    csrfToken,
    expiresAt,
  };
}
