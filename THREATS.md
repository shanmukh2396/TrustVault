# TrustVault — Threat Model & Security Analysis (`THREATS.md`)

> **Verification Status:** All 13 automated security integration tests in [backend/tests/security.test.ts](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/tests/security.test.ts) were executed and **passed** against an in-memory MongoDB replica set (`MongoMemoryReplSet` with WiredTiger ACID transactions). Live MongoDB Atlas connectivity (`db=trustvault`, `replicaSet=true`), `GET /api/health` (`{"success":true,"application":"TrustVault","database":"connected"}`), Vite `/api` proxy routing, and CORS preflight headers have also been verified locally against the configured Atlas cluster (`backend/.env`, excluded from Git). Full public cloud hosting (S3 + Render + Vercel) has not yet been deployed.

---

## 1. System Architecture

TrustVault is a three-tier web application:

1. **Client SPA (`frontend/`)**: React + TypeScript + Vite SPA served over HTTPS. Communicates exclusively with `/api/*` using Axios with `withCredentials: true` and sends `X-CSRF-Token` on all state-changing requests. Stores **no** authorization rules or session secrets in `localStorage`.
2. **Backend API (`backend/`)**: Node.js + Express + TypeScript REST API enforcing authentication (`requireAuth`), CSRF (`requireCsrf`), rate limiting, Zod validation, centralized authorization (`authorizeDocumentAccess`), magic-byte file verification, and atomic audit logging.
3. **Persistence & Private Storage**:
   - **MongoDB (MongoDB Atlas Replica Set) + Mongoose**: Stores `users`, `sessions`, `documents`, `shares`, `audit_logs`, and `audit_counters`. Uses multi-document ACID transactions (`majority` read/write concern) for atomic state changes + audit chain appends.
   - **Private Object Storage**: Local private folder outside webroot (`private_storage/`) in development or private S3-compatible bucket (`STORAGE_DRIVER=s3`) in production. Files are addressed strictly by UUID storage keys (`vault/<uuid>.bin`) and streamed only through authenticated backend endpoints.

---

## 2. Assets Requiring Protection

| Asset | Confidentiality | Integrity | Availability |
|---|---|---|---|
| Uploaded confidential documents | Critical | High (SHA-256 checksum) | High |
| User passwords / Argon2id hashes | Critical | Critical | High |
| Session tokens & CSRF secrets | Critical | Critical | High |
| Sharing permissions (`shares`) | High | Critical | High |
| Security audit logs (`audit_logs`) | High | Critical (SHA-256 hash chain) | High |
| Storage keys & internal server paths | High | High | Medium |

---

## 3. Security Boundaries

1. **Browser <-> API Boundary**: Untrusted client input; all cookies are `HttpOnly` (`tv_session`), all mutations require `X-CSRF-Token`, and all payloads are validated with Zod.
2. **Authentication Boundary**: `requireAuth` validates the SHA-256 hash of `tv_session` against `sessions` and checks `expiresAt` on every protected request.
3. **Document Authorization Boundary**: `authorizeDocumentAccess(userId, documentId, action)` evaluates live MongoDB ownership and active (`revokedAt: null`) shares before any metadata or file bytes leave the backend.
4. **Storage Boundary**: Private storage has zero public routes (`express.static` is never used; S3 buckets are private with no public URLs or ACLs).
5. **Audit Log Integrity Boundary**: Mongoose pre-hooks block `update*` / `delete*` on `AuditLogModel`, MongoDB replica-set transactions serialize appends via `AuditCounterModel`, and MongoDB Atlas custom roles can deny `update`/`remove` on `audit_logs` at the DB engine level.

---

## 4. Threat Actors

- **Unauthenticated External Attacker**: Probes endpoints, attempts brute-force login, NoSQL/regex injection, XSS, CSRF, or direct storage path guessing.
- **Malicious Authenticated User**: Registered user attempting IDOR against other users' documents, permission escalation (`VIEW` -> `DOWNLOAD`), or unauthorized sharing/deletion.
- **Revoked Recipient**: Previously authorized user attempting to replay old `/view` or `/download` API URLs after access revocation.
- **Compromised / Malicious Insider (Admin)**: Privileged `ADMIN` user attempting to read confidential document contents or impersonate users.
- **Database / Host Compromise**: Attacker gaining direct MongoDB collection write access attempting to erase or rewrite audit trails.

---

## 5. Attack Surfaces

- Authentication endpoints (`/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/profile`)
- Multipart file upload endpoint (`/api/documents/upload`)
- Document access & streaming endpoints (`/api/documents/:id`, `/view`, `/download`, `DELETE`)
- Sharing & recipient search endpoints (`/api/documents/:id/share`, `/shares`, `/api/users/search`)
- Audit endpoints (`/api/audit/*`) and Admin endpoints (`/api/admin/*`)
- MongoDB `audit_logs` collection and private object storage layer

---

## 6. Threat Modeling Using STRIDE

| Category | Threat Example | Implemented & Tested Mitigation |
|---|---|---|
| **Spoofing** | Credential stuffing, session hijacking, session fixation | Argon2id password hashing; SHA-256 hashed session tokens in MongoDB; `HttpOnly` + `SameSite` + `Secure` cookies; session regeneration on login; login rate limiting. |
| **Tampering** | Modifying audit history, spoofing MIME types, altering permissions | Append-only SHA-256 hash chain + Mongoose mutation-blocking hooks + external HMAC checkpoints; magic-byte & OOXML inspection; server-side Zod + authorization checks. |
| **Repudiation** | Denying upload, share, view, download, or revocation actions | MongoDB replica-set ACID transactions pairing state changes with `audit_logs` entries (fail-closed) containing `actorId`, `action`, `documentId`, `targetUserId`, UTC `timestamp`, and hash linkage. |
| **Information Disclosure** | Unauthorized file access (IDOR), leaking document existence, exposing storage keys/hashes | `authorizeDocumentAccess` returns uniform `403` for unauthorized and non-existent ObjectIds; Mongoose `select: false` on `passwordHash` and `storageKey` + explicit DTO serializers; `Cache-Control: no-store`. |
| **Denial of Service** | Brute-force login floods, oversized file uploads, ReDoS/regex injection | `express-rate-limit` on auth, API, and `/api/users/search`; Multer `10 MB` file limit (`413`); `1 MB` JSON body limit; regex metacharacter escaping (`escapeRegex`). |
| **Elevation of Privilege** | `VIEW` user calling `/download`; shared user sharing/deleting doc; regular user calling `/admin` | Centralized action-level checks in `authorizeDocumentAccess`; `requireAdmin` middleware; admins restricted to metadata & audit oversight without impersonation. |

---

## 7–17. Specific Threat Analyses & Mitigations

### 7. Broken Access Control
- **Risk**: Relying on React route guards or hidden UI buttons allows attackers to call REST endpoints directly.
- **Mitigation**: Every document route passes through `authorizeDocumentAccess(req.user.id, documentId, action)` in [authorizationService.ts](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/src/services/authorizationService.ts). Denied attempts log `ACCESS_DENIED` and return HTTP `403`.

### 8. Insecure Direct Object Reference (IDOR)
- **Risk**: Guessing or probing document IDs or share IDs in URLs (`/api/documents/:id/download`).
- **Mitigation**: All IDs are strictly validated against 24-hex MongoDB `ObjectId` format, and `authorizeDocumentAccess` returns uniform HTTP `403` whether an ObjectId does not exist or belongs to another user, preventing existence oracles.

### 9. Permission Escalation
- **Risk**: A `VIEW`-only recipient invoking `/download`, or a `DOWNLOAD` recipient attempting `POST /share`, `PATCH /shares/:shareId`, `DELETE /shares/:shareId`, or `DELETE /documents/:id`.
- **Mitigation**: `VIEW` permits only `VIEW`; `DOWNLOAD` permits only `VIEW` and `DOWNLOAD`; `SHARE`, `REVOKE`, and `DELETE` require `document.ownerId.toString() === userId`.

### 10. Revoked Access & Stale Links
- **Risk**: Cached permissions or long-lived signed storage URLs remaining valid after revocation.
- **Mitigation**: `authorizeDocumentAccess` queries live MongoDB state (`revokedAt: null`) on every request. Files are streamed directly via authenticated `/view` and `/download` endpoints with `Cache-Control: no-store, no-cache, must-revalidate, private`. No public or long-lived URLs are issued.

### 11. Session Theft & Fixation
- **Risk**: XSS stealing session tokens from `localStorage`, or attacker fixing a known session ID before victim login.
- **Mitigation**: Session tokens are 32-byte random hex stored only as SHA-256 hashes in MongoDB and delivered in `HttpOnly`, `SameSite`, `Secure` (prod) cookies (with TTL index cleanup plus live `expiresAt` validation). `loginUser()` deletes any pre-existing session cookie and issues a brand-new session token and CSRF token.

### 12. CSRF & XSS
- **Risk**: Cross-site state-changing requests reusing ambient cookies; malicious HTML/JS uploads executing inline.
- **Mitigation**: `requireCsrf` enforces a session-bound `X-CSRF-Token` header checked with `crypto.timingSafeEqual` on all `POST`/`PUT`/`PATCH`/`DELETE` authenticated requests plus `Origin` validation. Helmet CSP, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'; sandbox` on `/view` block inline script execution.

### 13. NoSQL & Regex Injection
- **Risk**: Attackers passing MongoDB query operator objects (`{ "$ne": null }`, `{ "$gt": "" }`) in JSON bodies or ReDoS payloads (`(a+)+$`) into user email search.
- **Mitigation**: Strict Zod type schemas (`z.string().email()`, `objectIdRegex`) reject object/operator payloads with HTTP `400` before queries execute, and `searchUsersByEmail` escapes all regex metacharacters (`escapeRegex`).

### 14. Malicious File Uploads
- **Risk**: Uploading executables, HTML/JS payloads, or ZIP archives renamed to `.pdf` or `.docx`.
- **Mitigation**: [fileSignature.ts](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/src/utils/fileSignature.ts) inspects magic bytes (`%PDF-`, PNG, JPEG, OLE2, UTF-8 text without NUL/control chars) and parses OOXML ZIP entries (`[Content_Types].xml` + `word/` or `xl/`), validates declared MIME consistency, enforces `10 MB` limit in Multer memory storage, and writes to randomized `vault/<uuid>.bin` keys.

### 15. Audit-Log Tampering
- **Risk**: Deleting or editing audit records to hide unauthorized activity, or breaking hash chains under concurrency.
- **Mitigation**:
  - `auditService.ts` exposes zero update/delete methods.
  - `AuditLogModel` registers Mongoose pre-hooks blocking `updateOne`, `updateMany`, `findOneAndUpdate`, `replaceOne`, `deleteOne`, `deleteMany`, and `findOneAndDelete`.
  - Concurrent appends touch `AuditCounterModel` (`_id: 'audit_seq'`) inside MongoDB replica-set ACID transactions (`WriteConflict` detection + retry) plus an in-process mutex, ensuring strictly monotonic `seq` values and zero chain forks.
  - Deleting documents never deletes or mutates `audit_logs`; immutable `documentId` and `metadata` snapshots remain intact.
  - Supplemental external HMAC-SHA256 checkpoints detect collection truncation or rewrites.

### 16. Insider Threats (Admin Scope)
- **Risk**: Administrators reading confidential documents or impersonating users.
- **Mitigation**: `ADMIN` endpoints (`/api/admin/users`, `/api/admin/documents`, `/api/admin/audit`) expose metadata and audit events only—no impersonation feature exists, admins cannot bypass `authorizeDocumentAccess` to download private files, and every admin console read writes an `ADMIN_ACTION` audit record.

### 17. Database Compromise
- **Risk**: A privileged DBA bypassing Mongoose hooks via raw MongoDB shell/driver (`db.audit_logs.updateOne(...)`) to rewrite the entire chain from genesis.
- **Mitigation**: Production MongoDB Atlas deployments should assign the application a custom role without `update`/`remove` privileges on `audit_logs`, and external HMAC-SHA256 checkpoints (`AUDIT_CHECKPOINT_FILE` signed with `AUDIT_CHECKPOINT_SECRET`) detect truncation or rewrites when stored off-host.

---

## 18–19. Threat-to-Test Mapping Table

All 13 automated tests in [backend/tests/security.test.ts](file:///c:/Users/shanm/Desktop/FSD%20Project/trust%20valut/backend/tests/security.test.ts) **executed and passed** (`vitest run` against `MongoMemoryReplSet` — 13/13 passed):

| Threat / Requirement | Automated Test Case (`security.test.ts`) | Verified Result |
|---|---|---|
| **G1** Unauthorized & Cross-User Access / IDOR | `G1 - No Unauthorized Access` | **PASS** — `401` unauthenticated; `403` for User B on `/`, `/view`, `/download`, random ObjectId, and post-delete old URL |
| **G2** Immediate Revocation & Stale URLs | `G2 - Immediate Access Revocation` | **PASS** — `200` before revoke; immediate `403` on `/view`, `/download`, metadata, and empty `/shared-with-me` after revoke |
| **G3** `VIEW` vs `DOWNLOAD` Enforcement | `G3 - Permission Enforcement` | **PASS** — `VIEW` gets `200` on `/view` and `403` on `/download`; `DOWNLOAD` gets `200` on `/download` |
| **G4** Owner-Only Management | `G4 - Owner Authorization` | **PASS** — Shared `DOWNLOAD` recipient gets `403` on share, list shares, patch share, revoke, delete, and audit view |
| **G5** Audit Completeness, Hook Lock & Tamper Detection | `G5 - Audit Integrity` | **PASS** — Exact 1:1 log counts; Mongoose `updateOne`/`deleteOne` rejected; post-delete chain verifies `true`; raw collection tamper makes `/api/audit/verify` return `valid: false` |
| Expired Sessions | `rejects expired sessions` | **PASS** — Expired session returns `401` |
| CSRF Attacks | `blocks CSRF attacks when X-CSRF-Token is missing or forged` | **PASS** — Missing or forged `X-CSRF-Token` returns `403` |
| Session Fixation | `prevents session fixation by issuing a fresh session token on login` | **PASS** — Old session deleted; new session & CSRF tokens issued |
| Spoofed / Oversized File Uploads | `rejects spoofed MIME types, fake OOXML zips, and oversized uploads` | **PASS** — Spoofed PDF/PNG/DOCX returns `400`; >10 MB returns `413`; valid DOCX returns `201` |
| NoSQL & Regex Injection | `resists NoSQL injection and regex injection payloads` | **PASS** — Operator injection returns `400`; regex metacharacters return `[]`; invalid ObjectId returns `400` |
| Brute-Force Login | `enforces login rate limiting (HTTP 429)` | **PASS** — Exceeding `loginMaxAttempts` returns `429` |
| Concurrent Revocation & Download | `handles concurrent revocation and download requests safely with intact MongoDB transaction audit chain` | **PASS** — Consistent `200`/`403` during race, strict `403` after, and `valid: true` hash chain |
| Admin Scoping & Auditing | `allows explicit ADMIN monitoring while auditing every admin action` | **PASS** — Non-admin gets `403`; admin gets `200` and `ADMIN_ACTION` events recorded |

---

## 20. Known Limitations

1. **Client-Side View Copying**: Any user granted `VIEW` permission receives viewable document bytes in their browser to render previews (PDF/images/text). While `/download` is strictly blocked server-side with `403`, a determined user could screenshot or capture rendered browser content.
2. **Downloaded Copies Cannot Be Recalled**: Revoking `DOWNLOAD` permission immediately blocks all future server access, but files previously downloaded to a recipient's local disk cannot be remotely deleted.
3. **Database Superuser / Atlas Admin Threat**: Mongoose hooks prevent application-level tampering and Atlas custom roles can block `update`/`remove` for the app user, but a privileged MongoDB Atlas owner with both full DB write privileges and `AUDIT_CHECKPOINT_SECRET` could rewrite collections. Production deployments should ship checkpoints to an external WORM store (e.g., S3 Object Lock).
4. **No Virus/Macro Sandbox**: Magic-byte and OOXML structural validation prevents extension/MIME spoofing, but files are not scanned by an external antivirus engine (e.g., ClamAV) or stripped of Office macros.
