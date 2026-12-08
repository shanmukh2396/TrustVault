# TrustVault — AI-Assisted Engineering & Migration Log (`PROMPTS.md`)

> **Accuracy Notice:** Every entry below reflects actual prompts, build/test outputs, and fixes observed in this session.

---

## Part A — Initial Architecture & UI Build

### 1. Initial Architecture & Security Design
- **What was requested:** Design TrustVault with React + Vite + Tailwind + Axios frontend, Express + TypeScript backend, private object storage, centralized `authorizeDocumentAccess`, and tamper-evident SHA-256 hash-chained audit logging.
- **Initial issue & resolution:** Upgraded `multer` from `1.x` to `multer@^2.0.0` after `npm install` flagged deprecation/CVE warnings.
- **Frontend build issues resolved:** Fixed `postcss` (`^8.4.49`) and `@types/react` / `@types/react-dom` (`^18.3.0`) dependency resolution errors, and added `frontend/src/vite-env.d.ts` (`/// <reference types="vite/client" />`) to resolve `TS2339: Property 'env' does not exist on type 'ImportMeta'`.

---

## Part B — PostgreSQL/Prisma to MongoDB Atlas & Mongoose Migration

### 2. Project Inspection & Schema Migration
- **What was requested:** Inspect the entire codebase and migrate database persistence from PostgreSQL + Prisma ORM to MongoDB (MongoDB Atlas) + Mongoose while preserving all G1–G5 security guarantees, ACID transaction safety for audit hash chains, and strict server-side authorization.
- **Key architectural decisions:**
  - Replaced UUID string identifiers with validated 24-hex MongoDB `ObjectId`s (`objectIdParamSchema`) across `Users`, `Sessions`, `Documents`, `Shares`, and `AuditLogs`.
  - Enforced a partial unique index on `shares` (`{ documentId: 1, recipientId: 1 }`, `{ unique: true, partialFilterExpression: { revokedAt: null } }`) so only one active share per `(documentId, recipientId)` can exist while revoked share history remains preserved.
  - Added `select: false` on `User.passwordHash` and `Document.storageKey` as defense-in-depth alongside explicit DTO serializers.
  - Replaced SQL regex/ILIKE email search with escaped regex (`escapeRegex`) in `searchUsersByEmail` to prevent ReDoS and regex injection.

### 3. Concurrency-Safe Audit Hash Chain with MongoDB Transactions
- **What was requested:** Preserve append-only, cryptographically hash-chained audit logging with concurrency-safe MongoDB transactions on a replica-set deployment.
- **Design challenge & solution:**
  - Under MongoDB WiredTiger snapshot isolation, two concurrent transactions that merely read the latest `AuditLog` document and insert new documents would risk colliding or reading stale tips if not serialized on a shared write target.
  - **Solution implemented:** Added an `AuditCounterModel` (`audit_counters`, `_id: 'audit_seq'`) seeded during startup (`ensureCollectionsAndIndexes()`). Inside `insertAuditRecord()`, the transaction first executes `AuditCounterModel.findOneAndUpdate({ _id: 'audit_seq' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after', session })`. Because every audit-writing transaction modifies this shared counter document, MongoDB's WiredTiger engine raises a `TransientTransactionError` (`WriteConflict`) on overlapping concurrent transactions, which `runInTransaction()` retries with jittered backoff—guaranteeing strict serializability and monotonic `seq` values across concurrent requests.
  - Added Mongoose pre-hooks on `AuditLogModel` blocking `updateOne`, `updateMany`, `findOneAndUpdate`, `replaceOne`, `deleteOne`, `deleteMany`, and `findOneAndDelete`.

### 4. Real Test Failures & Warnings Encountered During Migration
1. **`MongoMemoryReplSet` 10s startup timeout on Windows:**
   - **Observed error:** First `npm test` run failed in `beforeAll` with `GenericMMSError: Instance failed to start within 10000ms`.
   - **Why:** Default `MongoMemoryReplSet` instance `launchTimeout` (`10000ms`) was too short for initial WiredTiger + replica-set initialization on Windows.
   - **Fix applied:** Configured `instanceOpts: [{ launchTimeout: 60000, storageEngine: 'wiredTiger' }]` in [backend/tests/security.test.ts](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/tests/security.test.ts) and `hookTimeout: 120000` in [backend/vitest.config.ts](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/vitest.config.ts).
   - **Verification:** Re-ran `npm test` — all 13/13 security tests passed.
2. **Mongoose duplicate index & deprecation warnings:**
   - **Observed output:** Mongoose emitted `[MONGOOSE] Warning: Duplicate schema index` on `User.email`, `Session.sessionTokenHash`, `Session.userId`, `Document.storageKey`, `AuditLog.seq`, and deprecation warning for `new: true` in `findOneAndUpdate()`.
   - **Fix applied:** Removed redundant `.index(...)` declarations where `unique: true` or `index: true` was already declared on schema fields, and replaced `new: true` with `returnDocument: 'after'` in `auditService.ts`, `authService.ts`, and `sharingService.ts`.
   - **Verification:** Removed `@prisma/client`, `prisma`, `backend/prisma/`, and `src/db/prisma.ts`, then ran `npm run build` and `npm test` — 0 warnings, 0 errors, and 13/13 tests passed.

### 5. Environment Configuration & Live MongoDB Atlas Verification
- **What was requested:** Configure local `backend/.env` and `frontend/.env` for MongoDB Atlas (`db=trustvault`), port `5000`, `FRONTEND_URL`/`ALLOWED_ORIGINS` (`http://localhost:5173`), `MAX_FILE_SIZE=10485760`, generated random `SESSION_SECRET` / `AUDIT_CHECKPOINT_SECRET` (without adding unnecessary JWT auth), update `GET /api/health`, and rotate/update the Atlas URI (`trustvault_user` placeholder credentials in docs).
- **Changes made:**
  - Updated [backend/src/config/env.ts](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/src/config/env.ts) to support `PORT=5000`, `MONGODB_DB_NAME=trustvault`, `FRONTEND_URL`, `ALLOWED_ORIGINS`, `MAX_FILE_SIZE`, and `SESSION_SECRET`.
  - Updated `GET /api/health` in [backend/src/app.ts](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/src/app.ts) to return `{"success":true,"application":"TrustVault","database":"connected"}`.
  - Redacted URI credentials in [backend/src/server.ts](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/src/server.ts) error logging and updated Vite `/api` proxy in [frontend/vite.config.ts](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/frontend/vite.config.ts) to `http://localhost:5000`.
  - Kept all real credentials out of `.md` files and `.env.example` (stored exclusively in gitignored `backend/.env`).
- **Verification:**
  - Live MongoDB Atlas connection (`db=trustvault`, `replicaSet=true`) succeeded with `trustvault_user` on port `5000`.
  - `GET http://localhost:5000/api/health` and `GET http://localhost:5173/api/health` both returned `200 {"success":true,"application":"TrustVault","database":"connected"}`.
  - Full 13-test security suite (`npm test`) passed 13/13.
  - Public Render/Vercel/S3 hosting deployment remains ready via [render.yaml](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/render.yaml), [backend/Dockerfile](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/Dockerfile), and [frontend/vercel.json](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/frontend/vercel.json).
