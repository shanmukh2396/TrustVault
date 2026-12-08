import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  ALLOWED_ORIGINS: z.string().optional(),
  CORS_ORIGIN: z.string().optional(),
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),

  MONGODB_URI: z
    .string()
    .default('mongodb://localhost:27017/trustvault?replicaSet=rs0'),
  MONGODB_DB_NAME: z.string().min(1).default('trustvault'),

  SESSION_SECRET: z
    .string()
    .min(16)
    .default('dev-session-secret-change-in-production-64-chars'),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(12),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).optional(),

  AUDIT_GENESIS_HASH: z
    .string()
    .regex(/^[a-fA-F0-9]{64}$/, 'AUDIT_GENESIS_HASH must be a 64-char hex SHA-256 string')
    .default('0'.repeat(64)),
  AUDIT_CHECKPOINT_SECRET: z.string().min(16).optional(),
  AUDIT_CHECKPOINT_FILE: z.string().default('./private_storage/.audit_checkpoints.jsonl'),

  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  LOCAL_STORAGE_DIR: z.string().default('./private_storage'),
  MAX_FILE_SIZE: z.coerce.number().int().positive().optional(),
  MAX_FILE_SIZE_BYTES: z.coerce.number().int().positive().optional(),

  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z
    .string()
    .optional()
    .transform((v) => v !== 'false'),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().positive().default(15),
  RATE_LIMIT_API_MAX: z.coerce.number().int().positive().default(300),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;
const isProd = raw.NODE_ENV === 'production';
const effectiveCheckpointSecret = raw.AUDIT_CHECKPOINT_SECRET || raw.SESSION_SECRET;
const effectiveMaxFileSizeBytes = raw.MAX_FILE_SIZE ?? raw.MAX_FILE_SIZE_BYTES ?? 10 * 1024 * 1024;

export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

const VERCEL_PROJECT_ORIGIN_REGEX =
  /^https:\/\/(?:frontend|trustvault)(?:-[a-z0-9-]+)?-shanmukh2396(?:s-projects)?\.vercel\.app$/i;

const originCandidates = [
  ...(raw.ALLOWED_ORIGINS ? raw.ALLOWED_ORIGINS.split(',') : []),
  ...(raw.CORS_ORIGIN ? raw.CORS_ORIGIN.split(',') : []),
  raw.FRONTEND_URL,
  'https://frontend-rho-lake-61.vercel.app',
  ...(isProd ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']),
];

const normalizedOrigins = Array.from(
  new Set(originCandidates.map(normalizeOrigin).filter(Boolean))
);

export function isAllowedOrigin(origin: string): boolean {
  const normalized = normalizeOrigin(origin);
  if (normalizedOrigins.includes(normalized)) {
    return true;
  }
  return VERCEL_PROJECT_ORIGIN_REGEX.test(normalized);
}

if (isProd) {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI must be explicitly configured in production (MongoDB Atlas).');
    process.exit(1);
  }
  if (effectiveCheckpointSecret.startsWith('dev-session-secret')) {
    console.error('SESSION_SECRET / AUDIT_CHECKPOINT_SECRET must be set to a strong secret in production.');
    process.exit(1);
  }
  if (raw.STORAGE_DRIVER === 's3') {
    if (!raw.S3_BUCKET || !raw.S3_ACCESS_KEY_ID || !raw.S3_SECRET_ACCESS_KEY) {
      console.error('S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY are required when STORAGE_DRIVER=s3.');
      process.exit(1);
    }
  }
}

const effectiveCookieSecure =
  raw.COOKIE_SECURE !== undefined ? raw.COOKIE_SECURE : isProd;
const effectiveCookieSameSite: 'strict' | 'lax' | 'none' =
  raw.COOKIE_SAME_SITE ?? (isProd ? 'none' : 'lax');

export const env = {
  ...raw,
  TRUST_PROXY: raw.TRUST_PROXY !== undefined ? raw.TRUST_PROXY : isProd,
  AUDIT_CHECKPOINT_SECRET: effectiveCheckpointSecret,
  MAX_FILE_SIZE_BYTES: effectiveMaxFileSizeBytes,
  IS_PROD: isProd,
  COOKIE_SECURE_EFFECTIVE: effectiveCookieSecure,
  COOKIE_SAME_SITE: effectiveCookieSameSite,
  LOCAL_STORAGE_ABS_DIR: path.resolve(process.cwd(), raw.LOCAL_STORAGE_DIR),
  AUDIT_CHECKPOINT_ABS_FILE: path.resolve(process.cwd(), raw.AUDIT_CHECKPOINT_FILE),
  CORS_ORIGINS: normalizedOrigins,
};
