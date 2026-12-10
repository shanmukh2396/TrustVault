# TrustVault — Secure Document Sharing Platform

> **"Your Documents. Your Control. Your Security."**

TrustVault is a full-stack, security-first document sharing web application built with **React + TypeScript + Vite + Tailwind CSS** on the frontend and **Node.js + Express + TypeScript + Mongoose + MongoDB (MongoDB Atlas)** on the backend.

---

## Project Structure

```text
trust valut/
├── backend/
│   ├── src/
│   │   ├── config/env.ts                           # Zod-validated environment configuration
│   │   ├── controllers/                            # Thin HTTP controllers
│   │   ├── db/
│   │   │   ├── mongo.ts                            # Mongoose connection, replica-set detection & ACID transactions
│   │   │   └── seed.ts                             # Optional dev admin seed
│   │   ├── middleware/
│   │   │   ├── authMiddleware.ts                   # HTTP-only session cookie validation
│   │   │   ├── csrfMiddleware.ts                   # Session-bound X-CSRF-Token validation
│   │   │   ├── errorHandler.ts                     # Safe centralized error handler
│   │   │   └── rateLimiters.ts                     # Login, API, and user-search rate limiters
│   │   ├── models/
│   │   │   ├── User.ts                             # Users schema & unique email index
│   │   │   ├── Session.ts                          # Sessions schema & TTL / token hash indexes
│   │   │   ├── Document.ts                         # Documents schema & private storageKey field
│   │   │   ├── Share.ts                            # Shares schema & partial unique active-share index
│   │   │   ├── AuditLog.ts                         # Append-only AuditLogs + AuditCounter schemas
│   │   │   └── index.ts                            # Index sync & counter initialization
│   │   ├── routes/                                 # REST API routers (/api/auth, /documents, /audit, /admin, /users)
│   │   ├── services/
│   │   │   ├── auditService.ts                     # SHA-256 hash-chained append-only audit logger & verifier
│   │   │   ├── authService.ts                      # Argon2id hashing, session regeneration, login/logout
│   │   │   ├── authorizationService.ts             # Centralized authorizeDocumentAccess(userId, docId, action)
│   │   │   ├── dashboardService.ts                 # Real DB stats & scoped audit queries
│   │   │   ├── documentService.ts                  # Upload, streaming view/download, delete
│   │   │   ├── sharingService.ts                   # User search, grant/update/immediate revoke
│   │   │   └── storageService.ts                   # Private local / S3-compatible object storage
│   │   ├── utils/
│   │   │   ├── crypto.ts                           # SHA-256, HMAC-SHA256, canonical JSON, timingSafeEqual
│   │   │   └── fileSignature.ts                    # Magic-byte & OOXML ZIP validation
│   │   ├── validators/schemas.ts                   # Zod input validation schemas (ObjectId, auth, share, etc.)
│   │   ├── app.ts                                  # Express app factory
│   │   └── server.ts                               # HTTP server entrypoint
│   ├── tests/
│   │   └── security.test.ts                        # Hard-gate Vitest + Supertest suite (MongoMemoryReplSet)
│   ├── Dockerfile
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/                             # Layout, ProtectedRoute, TrustVaultLogo, Shadcn-style UI
│   │   ├── context/AuthContext.tsx                 # Session-backed auth state (no permissions in localStorage)
│   │   ├── lib/api.ts                              # Axios instance with credentials & X-CSRF-Token
│   │   ├── pages/                                  # All 12 TrustVault pages
│   │   └── types/index.ts
│   ├── package.json
│   ├── vercel.json
│   └── .env.example
├── docker-compose.yml                              # Local MongoDB 7 replica-set container (supports transactions)
├── render.yaml                                     # Render backend deployment blueprint
├── .env.example
├── THREATS.md                                      # Threat model & threat-to-test mapping
└── PROMPTS.md                                      # AI-assisted engineering & migration log
```

---

## Step-by-Step Local Execution Guide

### Prerequisites

- **Node.js** `v22+` and **npm**
- **MongoDB**:
  - **MongoDB Atlas** cluster (recommended for cloud/staging/prod — replica set + ACID transactions enabled by default), **or**
  - **Docker Desktop** running [docker-compose.yml](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/docker-compose.yml) (starts MongoDB 7 as single-node replica set `rs0`), **or**
  - Automated tests (`npm test`) run standalone out-of-the-box using an ephemeral `MongoMemoryReplSet` via `mongodb-memory-server`.

---

### Step 1: Start MongoDB (Atlas or Local Replica Set)

#### Option A — MongoDB Atlas (Recommended)
1. Create a free/dedicated cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with **readWrite** access on the `trustvault` database.
   - *Production hardening:* Use a restricted Atlas custom role that grants `insert` and `find` on `audit_logs` (denying `update` and `remove` on `audit_logs`!).
3. Allow your IP / deployment egress in Network Access and copy your SRV connection string (keeping real credentials only in gitignored `backend/.env`):
   ```text
   mongodb+srv://trustvault_user:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
   ```

#### Option B — Local Docker MongoDB 7 Replica Set
1. Start **Docker Desktop**.
2. From the repository root (`c:\Users\shanm\Desktop\FSD Project\trust valut`), run:
   ```powershell
   docker compose up -d
   ```
   This initializes MongoDB 7 as replica set `rs0` on `localhost:27017`.

---

### Step 2: Configure Environment Variables

1. Copy the backend environment template:
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
2. Edit `backend\.env` and set `MONGODB_URI` (replace `<password>` and `<cluster>` with your real Atlas credentials—never commit `backend/.env`):
   - For MongoDB Atlas:
     ```env
     PORT=5000
     MONGODB_URI=mongodb+srv://trustvault_user:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
     MONGODB_DB_NAME=trustvault
     FRONTEND_URL=http://localhost:5173
     ALLOWED_ORIGINS=http://localhost:5173
     MAX_FILE_SIZE=10485760
     ```
   - For local Docker replica set:
     ```env
     MONGODB_URI=mongodb://localhost:27017/trustvault?replicaSet=rs0
     MONGODB_DB_NAME=trustvault
     ```
   - Set `AUDIT_CHECKPOINT_SECRET` to a random 64-character hex string in production.

3. Copy the frontend environment template:
   ```powershell
   Copy-Item frontend\.env.example frontend\.env
   ```
   *(Leave `VITE_API_BASE_URL=` blank for local development so Vite proxies `/api` requests to `http://localhost:5000`.)*

---

### Step 3: Install Dependencies & Optional Admin Seed

#### Backend Setup
```powershell
cd backend
npm install
```

*(Optional — Seed a development Administrator account for testing `/admin`)*:
```powershell
# Default seeded admin: admin@trustvault.local / AdminVault!2026
# Override with $env:SEED_ADMIN_EMAIL and $env:SEED_ADMIN_PASSWORD if desired
npm run seed
```

#### Frontend Setup
```powershell
cd ..\frontend
npm install
```

---

### Step 4: Run the Automated Security Test Suite (Hard Gate)

The security suite uses `MongoMemoryReplSet` (a real MongoDB replica set running WiredTiger with multi-document ACID transactions), or an explicit `TEST_MONGODB_URI` if set:

```powershell
cd ..\backend
npm test
```

What `npm test` verifies (`backend/tests/security.test.ts` — 17 integration tests):
- **G1 — No Unauthorized Access**: Unauthenticated requests (`401`), cross-user metadata/view/download (`403`), IDOR `ObjectId` probing (`403`), and post-delete old URL access (`403`).
- **G2 — Immediate Access Revocation**: Share -> verify access -> revoke -> verify subsequent `/view`, `/download`, metadata, and `/shared-with-me` immediately block access (`403`).
- **G3 — Permission Enforcement**: `VIEW` permits `/view` (`200`) and rejects `/download` (`403`), then upgrading to `DOWNLOAD` permits `/download` (`200`).
- **G4 — Owner Authorization**: Non-owners (even with `DOWNLOAD` share) cannot share, view share list, modify permissions, revoke another user's share, delete the document, or read owner audit logs (`403`).
- **G5 — Audit Integrity**: Exact 1:1 audit events per action, Mongoose `updateOne`/`deleteOne` mutations blocked by append-only schema hooks, document deletion preserves audit history and hash chain, and simulated direct collection tampering causes `GET /api/audit/verify` to fail.
- **Hardening Checks**: Expired sessions (`401`), missing/forged `X-CSRF-Token` (`403`), session fixation regeneration, spoofed MIME/extension/OOXML uploads (`400`), oversized files (`413`), NoSQL/regex injection resistance (`400`/`[]`), login & change-password rate limiting (`429`), concurrent revocation + download consistency with intact MongoDB transaction chain, secure password change with session rotation/revocation, and scoped `ADMIN` auditing.

---

### Step 5: Run the Application Locally

Open **two terminals** (with MongoDB Atlas or local Docker `rs0` configured in `backend/.env`):

**Terminal 1 — Backend API (`http://localhost:5000`)**
```powershell
cd "c:\Users\shanm\Desktop\FSD Project\trust valut\backend"
npm run dev
```

**Terminal 2 — Frontend UI (`http://localhost:5173`)**
```powershell
cd "c:\Users\shanm\Desktop\FSD Project\trust valut\frontend"
npm run dev
```

Open **http://localhost:5173** in your browser.

---

### Step 6: Manual End-to-End Verification Checklist

1. Register **User A** (`alice@example.com`) at `/register` using a strong password (10+ chars, upper, lower, digit, symbol).
2. Upload a confidential PDF/PNG/TXT file at `/upload`.
3. Open a private/incognito browser window and register **User B** (`bob@example.com`).
4. Verify **User B** sees nothing in `/shared` and receives Access Denied if navigating to User A's `/documents/<docId>`.
5. As **User A**, go to **Manage Sharing**, search for `bob@example.com`, and grant **VIEW** permission.
6. As **User B**, open the document from `/shared`: confirm preview works and download controls are hidden.
7. As **User A**, upgrade User B's permission to **DOWNLOAD**, refresh as User B, and confirm **Download Original** succeeds.
8. As **User A**, click **Revoke** on User B's share. Immediately refresh User B's document viewer or `/shared` page and confirm access is blocked immediately.
9. As **User A**, visit `/audit`, filter events, inspect cryptographic hashes, and click **Re-Verify Chain** to confirm `valid: true`.
10. Optionally log in as the seeded admin (`admin@trustvault.local` / `AdminVault!2026`) and inspect `/admin`.

---

## Production Deployment Instructions

### 1. Database (MongoDB Atlas)
1. Provision a MongoDB Atlas cluster (M0+ supports replica sets & multi-document ACID transactions).
2. Create an application database user with `readWrite` on `trustvault` (or a custom role denying `update`/`remove` on `audit_logs`).
3. Configure Network Access and copy your `MONGODB_URI` (`mongodb+srv://...`).
4. Startup automatically ensures collections, unique/partial indexes, and the `audit_seq` sequence counter via `ensureCollectionsAndIndexes()`.

### 2. Private Object Storage (AWS S3 / Cloudflare R2 / Backblaze B2)
1. Create a **private** bucket (block all public access, no public bucket policy).
2. Create an IAM/API key scoped to `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on that bucket.

### 3. Backend API (Render or Railway)
Deploy `backend/` (via [render.yaml](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/render.yaml) or [backend/Dockerfile](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/Dockerfile)) with:
- `NODE_ENV=production`
- `TRUST_PROXY=true`
- `CORS_ORIGIN=https://<your-vercel-domain>.vercel.app`
- `COOKIE_SECURE=true`
- `COOKIE_SAME_SITE=none` *(required when frontend and backend are on different domains; use `lax` or `strict` if sharing the same parent domain)*
- `STORAGE_DRIVER=s3`
- `MONGODB_URI=mongodb+srv://...`
- `MONGODB_DB_NAME=trustvault`
- `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
- `AUDIT_CHECKPOINT_SECRET=<64-char random hex>`
- Health check path: `/api/health` (pings MongoDB via `db.admin().command({ ping: 1 })`)

### 4. Frontend (Vercel)
1. Import the repository in Vercel with Root Directory set to `frontend`.
2. Set environment variable:
   - `VITE_API_BASE_URL=https://<your-backend-domain>/api`
3. Deploy ([frontend/vercel.json](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/frontend/vercel.json) handles SPA route rewrites).

---

## Change Password Feature & API Reference

Users can update their account password directly from **Settings** (`/profile`):
- **Frontend Validation & UX**:
  - Current Password, New Password, and Confirm New Password fields with show/hide toggles (`Eye`/`EyeOff`).
  - Enforces required fields, password strength (10+ characters, uppercase, lowercase, digit, special character), non-identical new password, confirmation match, duplicate-submit prevention, and automatic form clearing on success.
- **API Endpoint**: `PATCH /api/auth/change-password`
  - **Auth & Security**: Requires authenticated `tv_session` cookie (`requireAuth`), valid `X-CSRF-Token` (`requireCsrf`), and rate limiting (`createPasswordChangeRateLimiter`). User identity is derived exclusively from the verified server session.
  - **Request Body**:
    ```json
    {
      "currentPassword": "current-password",
      "newPassword": "NewStrong!Password2027"
    }
    ```
  - **Behavior**: Verifies `currentPassword` with Argon2id, hashes `newPassword` with Argon2id, updates only `passwordHash` in MongoDB, revokes all other active sessions for the user, rotates the current session & CSRF tokens, and records a `PASSWORD_CHANGED` audit entry inside a MongoDB transaction.
  - **Responses**:
    - `200`: `{ "message": "Password changed successfully.", "csrfToken": "...", "expiresAt": "..." }` (plus rotated `HttpOnly` `tv_session` and `tv_csrf` cookies)
    - `400`: Validation error (weak password, missing fields, identical new password, or mismatched confirmation)
    - `401`: Unauthenticated or incorrect current password
    - `403`: Missing/invalid CSRF token
    - `429`: Rate limit exceeded
