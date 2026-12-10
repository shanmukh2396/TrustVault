import fs from 'fs/promises';
import AdmZip from 'adm-zip';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { connectMongo, disconnectMongo, isReplicaSetSupported } from '../src/db/mongo';
import {
  AuditCounterModel,
  AuditLogModel,
  DocumentModel,
  ensureCollectionsAndIndexes,
  SessionModel,
  ShareModel,
  UserModel,
  UserRole,
} from '../src/models';

const app = createApp({ loginMaxAttempts: 500, apiMaxRequests: 5000 });

let replSet: MongoMemoryReplSet | null = null;

// Valid minimal file fixtures matching strict magic-byte validation
const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'utf8');
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);
const VALID_TXT_BUFFER = Buffer.from('Confidential TrustVault security brief.\nLine 2.\n', 'utf8');

function createValidDocxBuffer(): Buffer {
  const zip = new AdmZip();
  zip.addFile('[Content_Types].xml', Buffer.from('<Types></Types>', 'utf8'));
  zip.addFile('word/document.xml', Buffer.from('<w:document>Confidential</w:document>', 'utf8'));
  return zip.toBuffer();
}

function createFakeZipAsDocxBuffer(): Buffer {
  const zip = new AdmZip();
  zip.addFile('malicious.txt', Buffer.from('Not a real docx', 'utf8'));
  return zip.toBuffer();
}

async function resetDatabaseAndStorage() {
  await Promise.all([
    AuditLogModel.collection.deleteMany({}),
    ShareModel.deleteMany({}),
    DocumentModel.deleteMany({}),
    SessionModel.deleteMany({}),
    UserModel.deleteMany({}),
    AuditCounterModel.updateOne({ _id: 'audit_seq' }, { $set: { seq: 0 } }, { upsert: true }),
  ]);

  await fs.rm(env.LOCAL_STORAGE_ABS_DIR, { recursive: true, force: true });
  await fs.mkdir(env.LOCAL_STORAGE_ABS_DIR, { recursive: true });
}

interface TestUserSession {
  agent: ReturnType<typeof request.agent>;
  user: { id: string; name: string; email: string; role: string };
  csrfToken: string;
}

async function registerTestUser(
  name: string,
  email: string,
  password = 'StrongVault!Password2026'
): Promise<TestUserSession> {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name,
    email,
    password,
    confirmPassword: password,
  });
  expect(res.status).toBe(201);
  return {
    agent,
    user: res.body.user,
    csrfToken: res.body.csrfToken,
  };
}

describe('TrustVault MongoDB Security Hard-Gate Suite', () => {
  beforeAll(async () => {
    const externalUri = process.env.TEST_MONGODB_URI;
    if (externalUri) {
      await connectMongo(externalUri);
    } else {
      replSet = await MongoMemoryReplSet.create({
        replSet: { count: 1, storageEngine: 'wiredTiger' },
        instanceOpts: [{ launchTimeout: 60000, storageEngine: 'wiredTiger' }],
      });
      await connectMongo(replSet.getUri());
    }
    await ensureCollectionsAndIndexes();
    expect(isReplicaSetSupported()).toBe(true);
  });

  beforeEach(async () => {
    await resetDatabaseAndStorage();
  });

  afterAll(async () => {
    await resetDatabaseAndStorage();
    await disconnectMongo();
    if (replSet) {
      await replSet.stop();
    }
  });

  // =========================================================================
  // G1 - NO UNAUTHORIZED ACCESS
  // =========================================================================
  describe('G1 - No Unauthorized Access', () => {
    it('denies unauthenticated access and cross-user access to private documents', async () => {
      const userA = await registerTestUser('Alice Owner', 'alice@trustvault.test');
      const userB = await registerTestUser('Bob Attacker', 'bob@trustvault.test');

      // User A uploads a private document
      const uploadRes = await userA.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', userA.csrfToken)
        .field('title', 'A-Private-Secret')
        .field('description', 'Top secret roadmap')
        .attach('file', VALID_PDF_BUFFER, {
          filename: 'secret.pdf',
          contentType: 'application/pdf',
        });

      expect(uploadRes.status).toBe(201);
      const docId = uploadRes.body.document.id;
      expect(uploadRes.body.document.storageKey).toBeUndefined();

      // Unauthenticated requests fail with 401
      expect((await request(app).get(`/api/documents/${docId}`)).status).toBe(401);
      expect((await request(app).get(`/api/documents/${docId}/view`)).status).toBe(401);
      expect((await request(app).get(`/api/documents/${docId}/download`)).status).toBe(401);

      // User B attempts to access metadata, view, download
      expect((await userB.agent.get(`/api/documents/${docId}`)).status).toBe(403);
      expect((await userB.agent.get(`/api/documents/${docId}/view`)).status).toBe(403);
      expect((await userB.agent.get(`/api/documents/${docId}/download`)).status).toBe(403);

      // User B probes a random non-existent ObjectId (uniform 403 prevents IDOR enumeration)
      const randomId = new mongoose.Types.ObjectId().toString();
      expect((await userB.agent.get(`/api/documents/${randomId}/download`)).status).toBe(403);

      // User A deletes document, then User A/B accessing old URL fails
      const delRes = await userA.agent
        .delete(`/api/documents/${docId}`)
        .set('X-CSRF-Token', userA.csrfToken);
      expect(delRes.status).toBe(200);

      expect((await userB.agent.get(`/api/documents/${docId}/view`)).status).toBe(403);
      expect((await userA.agent.get(`/api/documents/${docId}`)).status).toBe(403);
    });
  });

  // =========================================================================
  // G2 - IMMEDIATE ACCESS REVOCATION
  // =========================================================================
  describe('G2 - Immediate Access Revocation', () => {
    it('immediately blocks all future view, download, and metadata requests after revocation', async () => {
      const userA = await registerTestUser('Alice', 'alice2@trustvault.test');
      const userB = await registerTestUser('Bob', 'bob2@trustvault.test');

      const uploadRes = await userA.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', userA.csrfToken)
        .field('title', 'Board Minutes')
        .attach('file', VALID_PDF_BUFFER, {
          filename: 'minutes.pdf',
          contentType: 'application/pdf',
        });
      expect(uploadRes.status).toBe(201);
      const docId = uploadRes.body.document.id;

      // Share with DOWNLOAD permission
      const shareRes = await userA.agent
        .post(`/api/documents/${docId}/share`)
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ recipientEmail: userB.user.email, permission: 'DOWNLOAD' });
      expect(shareRes.status).toBe(201);
      const shareId = shareRes.body.share.id;

      // User B accesses successfully before revocation
      expect((await userB.agent.get(`/api/documents/${docId}/view`)).status).toBe(200);
      expect((await userB.agent.get(`/api/documents/${docId}/download`)).status).toBe(200);

      // User A revokes User B's permission
      const revokeRes = await userA.agent
        .delete(`/api/documents/${docId}/shares/${shareId}`)
        .set('X-CSRF-Token', userA.csrfToken);
      expect(revokeRes.status).toBe(200);
      expect(revokeRes.body.share.active).toBe(false);
      expect(revokeRes.body.share.revokedAt).toBeTruthy();

      // User B retries view, download, and metadata with the same document ID
      expect((await userB.agent.get(`/api/documents/${docId}/view`)).status).toBe(403);
      expect((await userB.agent.get(`/api/documents/${docId}/download`)).status).toBe(403);
      expect((await userB.agent.get(`/api/documents/${docId}`)).status).toBe(403);

      // Shared-with-me list no longer shows the document
      const sharedList = await userB.agent.get('/api/documents/shared-with-me');
      expect(sharedList.status).toBe(200);
      expect(sharedList.body.sharedDocuments).toHaveLength(0);
    });
  });

  // =========================================================================
  // G3 - PERMISSION ENFORCEMENT
  // =========================================================================
  describe('G3 - Permission Enforcement (VIEW vs DOWNLOAD)', () => {
    it('enforces VIEW-only preview while blocking download until upgraded to DOWNLOAD', async () => {
      const userA = await registerTestUser('Alice', 'alice3@trustvault.test');
      const userB = await registerTestUser('Bob', 'bob3@trustvault.test');

      const uploadRes = await userA.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', userA.csrfToken)
        .field('title', 'Architecture Diagram')
        .attach('file', VALID_PNG_BUFFER, {
          filename: 'arch.png',
          contentType: 'image/png',
        });
      const docId = uploadRes.body.document.id;

      // Grant VIEW permission
      const shareRes = await userA.agent
        .post(`/api/documents/${docId}/share`)
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ recipientEmail: userB.user.email, permission: 'VIEW' });
      expect(shareRes.status).toBe(201);
      const shareId = shareRes.body.share.id;

      // VIEW allows preview
      expect((await userB.agent.get(`/api/documents/${docId}/view`)).status).toBe(200);

      // VIEW denies direct download API call
      expect((await userB.agent.get(`/api/documents/${docId}/download`)).status).toBe(403);

      // Upgrade permission to DOWNLOAD
      const upgradeRes = await userA.agent
        .patch(`/api/documents/${docId}/shares/${shareId}`)
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ permission: 'DOWNLOAD' });
      expect(upgradeRes.status).toBe(200);
      expect(upgradeRes.body.share.permission).toBe('DOWNLOAD');

      // Download now succeeds
      const allowedDownload = await userB.agent.get(`/api/documents/${docId}/download`);
      expect(allowedDownload.status).toBe(200);
      expect(Buffer.compare(allowedDownload.body, VALID_PNG_BUFFER)).toBe(0);
    });
  });

  // =========================================================================
  // G4 - OWNER AUTHORIZATION
  // =========================================================================
  describe('G4 - Owner Authorization', () => {
    it('denies non-owners (including shared recipients) from sharing, updating, revoking, deleting, or reading owner audit logs', async () => {
      const userA = await registerTestUser('Alice', 'alice4@trustvault.test');
      const userB = await registerTestUser('Bob', 'bob4@trustvault.test');
      const userC = await registerTestUser('Charlie', 'charlie4@trustvault.test');

      const uploadRes = await userA.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', userA.csrfToken)
        .field('title', 'Owner Only Doc')
        .attach('file', VALID_TXT_BUFFER, {
          filename: 'notes.txt',
          contentType: 'text/plain',
        });
      const docId = uploadRes.body.document.id;

      const shareB = await userA.agent
        .post(`/api/documents/${docId}/share`)
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ recipientEmail: userB.user.email, permission: 'DOWNLOAD' });
      expect(shareB.status).toBe(201);

      const shareC = await userA.agent
        .post(`/api/documents/${docId}/share`)
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ recipientEmail: userC.user.email, permission: 'VIEW' });
      expect(shareC.status).toBe(201);
      const charlieShareId = shareC.body.share.id;

      // Bob attempts to share User A's document
      expect(
        (
          await userB.agent
            .post(`/api/documents/${docId}/share`)
            .set('X-CSRF-Token', userB.csrfToken)
            .send({ recipientEmail: 'charlie4@trustvault.test', permission: 'DOWNLOAD' })
        ).status
      ).toBe(403);

      // Bob attempts to list shares
      expect((await userB.agent.get(`/api/documents/${docId}/shares`)).status).toBe(403);

      // Bob attempts to change Charlie's permission
      expect(
        (
          await userB.agent
            .patch(`/api/documents/${docId}/shares/${charlieShareId}`)
            .set('X-CSRF-Token', userB.csrfToken)
            .send({ permission: 'DOWNLOAD' })
        ).status
      ).toBe(403);

      // Bob attempts to revoke Charlie's permission
      expect(
        (
          await userB.agent
            .delete(`/api/documents/${docId}/shares/${charlieShareId}`)
            .set('X-CSRF-Token', userB.csrfToken)
        ).status
      ).toBe(403);

      // Bob attempts to delete User A's document
      expect(
        (
          await userB.agent
            .delete(`/api/documents/${docId}`)
            .set('X-CSRF-Token', userB.csrfToken)
        ).status
      ).toBe(403);

      // Bob attempts to read User A's document audit history
      expect((await userB.agent.get(`/api/audit/document/${docId}`)).status).toBe(403);

      // Regular users cannot access admin endpoints
      expect((await userB.agent.get('/api/admin/users')).status).toBe(403);
    });
  });

  // =========================================================================
  // G5 - AUDIT INTEGRITY & TAMPER DETECTION
  // =========================================================================
  describe('G5 - Audit Integrity', () => {
    it('records exact one-to-one hash-chained audit events, blocks Mongoose mutations, and detects DB tampering', async () => {
      const userA = await registerTestUser('Alice', 'alice5@trustvault.test');
      const userB = await registerTestUser('Bob', 'bob5@trustvault.test');

      // Failed login
      const badLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice5@trustvault.test', password: 'WrongPassword!123' });
      expect(badLogin.status).toBe(401);

      // Upload
      const uploadRes = await userA.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', userA.csrfToken)
        .field('title', 'Audit Trail Doc')
        .attach('file', VALID_PDF_BUFFER, {
          filename: 'audit.pdf',
          contentType: 'application/pdf',
        });
      const docId = uploadRes.body.document.id;

      // Share
      const shareRes = await userA.agent
        .post(`/api/documents/${docId}/share`)
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ recipientEmail: userB.user.email, permission: 'DOWNLOAD' });
      const shareId = shareRes.body.share.id;

      // View + Download by User B
      expect((await userB.agent.get(`/api/documents/${docId}/view`)).status).toBe(200);
      expect((await userB.agent.get(`/api/documents/${docId}/download`)).status).toBe(200);

      // Revoke
      expect(
        (
          await userA.agent
            .delete(`/api/documents/${docId}/shares/${shareId}`)
            .set('X-CSRF-Token', userA.csrfToken)
        ).status
      ).toBe(200);

      // Logout
      expect(
        (
          await userB.agent
            .post('/api/auth/logout')
            .set('X-CSRF-Token', userB.csrfToken)
        ).status
      ).toBe(200);

      // Verify exact event counts
      const allLogs = await AuditLogModel.find({}).sort({ seq: 1 }).lean();
      const countAction = (action: string) => allLogs.filter((l) => l.action === action).length;

      expect(countAction('USER_REGISTERED')).toBe(2);
      expect(countAction('LOGIN_FAILED')).toBe(1);
      expect(countAction('DOCUMENT_UPLOADED')).toBe(1);
      expect(countAction('DOCUMENT_SHARED')).toBe(1);
      expect(countAction('DOCUMENT_VIEWED')).toBe(1);
      expect(countAction('DOCUMENT_DOWNLOADED')).toBe(1);
      expect(countAction('ACCESS_REVOKED')).toBe(1);
      expect(countAction('LOGOUT')).toBe(1);

      // Verify document deletion preserves audit history and hash chain
      expect(
        (
          await userA.agent
            .delete(`/api/documents/${docId}`)
            .set('X-CSRF-Token', userA.csrfToken)
        ).status
      ).toBe(200);

      const postDeleteVerify = await userA.agent.get('/api/audit/verify');
      expect(postDeleteVerify.status).toBe(200);
      expect(postDeleteVerify.body.verification.valid).toBe(true);
      expect(postDeleteVerify.body.verification.totalRecords).toBe(10);

      // Application/ODM-level UPDATE or DELETE on AuditLogModel is blocked
      await expect(
        AuditLogModel.updateOne({ seq: 1 }, { $set: { action: 'LOGOUT' } })
      ).rejects.toThrow(/append-only/i);

      await expect(AuditLogModel.deleteOne({ seq: 1 })).rejects.toThrow(/append-only/i);

      // Simulate privileged direct collection tampering in MongoDB
      await AuditLogModel.collection.updateOne(
        { seq: 3 },
        { $set: { metadata: { tampered: true } } }
      );

      const tamperedVerify = await userA.agent.get('/api/audit/verify');
      expect(tamperedVerify.status).toBe(200);
      expect(tamperedVerify.body.verification.valid).toBe(false);
      expect(tamperedVerify.body.verification.brokenAtSeq).toBe('3');
      expect(tamperedVerify.body.verification.reason).toContain('Record hash mismatch');
    });
  });

  // =========================================================================
  // ADDITIONAL SECURITY CONTROLS
  // =========================================================================
  describe('Additional Security Hardening Tests', () => {
    it('rejects expired sessions', async () => {
      const user = await registerTestUser('Expired User', 'expired@trustvault.test');

      await SessionModel.updateMany(
        { userId: new mongoose.Types.ObjectId(user.user.id) },
        { $set: { expiresAt: new Date(Date.now() - 60_000) } }
      );

      const res = await user.agent.get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('blocks CSRF attacks when X-CSRF-Token is missing or forged', async () => {
      const user = await registerTestUser('CSRF User', 'csrf@trustvault.test');

      const missingCsrf = await user.agent
        .post('/api/documents/upload')
        .field('title', 'No CSRF')
        .attach('file', VALID_TXT_BUFFER, { filename: 'a.txt', contentType: 'text/plain' });
      expect(missingCsrf.status).toBe(403);

      const wrongCsrf = await user.agent
        .post('/api/auth/logout')
        .set('X-CSRF-Token', 'forged-token-value');
      expect(wrongCsrf.status).toBe(403);
    });

    it('prevents session fixation by issuing a fresh session token on login', async () => {
      const user = await registerTestUser(
        'Fixation User',
        'fixation@trustvault.test',
        'Fixation!Pass2026'
      );
      const preLoginRes = await user.agent.get('/api/auth/me');
      expect(preLoginRes.status).toBe(200);
      const oldCsrf = preLoginRes.body.csrfToken;

      const sessionsBefore = await SessionModel.find({
        userId: new mongoose.Types.ObjectId(user.user.id),
      }).lean();
      expect(sessionsBefore).toHaveLength(1);
      const oldSessionId = sessionsBefore[0]._id;

      const relogin = await user.agent.post('/api/auth/login').send({
        email: 'fixation@trustvault.test',
        password: 'Fixation!Pass2026',
      });
      expect(relogin.status).toBe(200);
      expect(relogin.body.csrfToken).not.toBe(oldCsrf);

      const oldSessionStillExists = await SessionModel.findById(oldSessionId).lean();
      expect(oldSessionStillExists).toBeNull();
    });

    it('rejects spoofed MIME types, fake OOXML zips, and oversized uploads', async () => {
      const user = await registerTestUser('Upload Tester', 'upload@trustvault.test');

      const htmlAsPdf = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
      expect(
        (
          await user.agent
            .post('/api/documents/upload')
            .set('X-CSRF-Token', user.csrfToken)
            .field('title', 'Spoofed PDF')
            .attach('file', htmlAsPdf, { filename: 'evil.pdf', contentType: 'application/pdf' })
        ).status
      ).toBe(400);

      expect(
        (
          await user.agent
            .post('/api/documents/upload')
            .set('X-CSRF-Token', user.csrfToken)
            .field('title', 'PNG as PDF')
            .attach('file', VALID_PNG_BUFFER, {
              filename: 'image.pdf',
              contentType: 'application/pdf',
            })
        ).status
      ).toBe(400);

      expect(
        (
          await user.agent
            .post('/api/documents/upload')
            .set('X-CSRF-Token', user.csrfToken)
            .field('title', 'Fake DOCX')
            .attach('file', createFakeZipAsDocxBuffer(), {
              filename: 'fake.docx',
              contentType:
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            })
        ).status
      ).toBe(400);

      expect(
        (
          await user.agent
            .post('/api/documents/upload')
            .set('X-CSRF-Token', user.csrfToken)
            .field('title', 'Real DOCX')
            .attach('file', createValidDocxBuffer(), {
              filename: 'real.docx',
              contentType:
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            })
        ).status
      ).toBe(201);

      const oversized = Buffer.alloc(env.MAX_FILE_SIZE_BYTES + 1024, 0x41);
      expect(
        (
          await user.agent
            .post('/api/documents/upload')
            .set('X-CSRF-Token', user.csrfToken)
            .field('title', 'Too Big')
            .attach('file', oversized, { filename: 'big.txt', contentType: 'text/plain' })
        ).status
      ).toBe(413);
    });

    it('resists NoSQL injection and regex injection payloads', async () => {
      const user = await registerTestUser('NoSQLi Tester', 'nosqli@trustvault.test');

      // Object operator injection in login body
      const nosqliLogin = await request(app).post('/api/auth/login').send({
        email: { $ne: null },
        password: { $gt: '' },
      });
      expect(nosqliLogin.status).toBe(400);

      // Malicious regex / operator query in search
      const regexSearch = await user.agent
        .get('/api/users/search')
        .query({ email: '(a+)+$|^.*[$ne]' });
      expect(regexSearch.status).toBe(200);
      expect(regexSearch.body.users).toEqual([]);

      // Invalid ObjectId parameter
      const badIdRes = await user.agent.get('/api/documents/not-a-valid-object-id');
      expect(badIdRes.status).toBe(400);
    });

    it('enforces login rate limiting (HTTP 429)', async () => {
      const strictApp = createApp({ loginMaxAttempts: 3, apiMaxRequests: 1000 });
      for (let i = 0; i < 3; i += 1) {
        const res = await request(strictApp).post('/api/auth/login').send({
          email: 'nobody@trustvault.test',
          password: 'WrongPassword!123',
        });
        expect(res.status).toBe(401);
      }

      const limited = await request(strictApp).post('/api/auth/login').send({
        email: 'nobody@trustvault.test',
        password: 'WrongPassword!123',
      });
      expect(limited.status).toBe(429);
    });

    it('handles concurrent revocation and download requests safely with intact MongoDB transaction audit chain', async () => {
      const userA = await registerTestUser('Alice Concurrency', 'alice-conc@trustvault.test');
      const userB = await registerTestUser('Bob Concurrency', 'bob-conc@trustvault.test');

      const uploadRes = await userA.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', userA.csrfToken)
        .field('title', 'Concurrent Doc')
        .attach('file', VALID_PDF_BUFFER, { filename: 'conc.pdf', contentType: 'application/pdf' });
      const docId = uploadRes.body.document.id;

      const shareRes = await userA.agent
        .post(`/api/documents/${docId}/share`)
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ recipientEmail: userB.user.email, permission: 'DOWNLOAD' });
      const shareId = shareRes.body.share.id;

      // Fire concurrent revoke + download requests
      const [revokeRes, ...downloadResults] = await Promise.all([
        userA.agent
          .delete(`/api/documents/${docId}/shares/${shareId}`)
          .set('X-CSRF-Token', userA.csrfToken),
        userB.agent.get(`/api/documents/${docId}/download`),
        userB.agent.get(`/api/documents/${docId}/download`),
        userB.agent.get(`/api/documents/${docId}/download`),
      ]);

      expect(revokeRes.status).toBe(200);
      for (const dl of downloadResults) {
        expect([200, 403]).toContain(dl.status);
      }

      // After revocation settled, every subsequent download MUST be 403
      expect((await userB.agent.get(`/api/documents/${docId}/download`)).status).toBe(403);

      // Hash chain remains 100% intact with strictly monotonic seq numbers
      const verifyRes = await userA.agent.get('/api/audit/verify');
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.verification.valid).toBe(true);
    });

    it('allows explicit ADMIN monitoring while auditing every admin action', async () => {
      const userA = await registerTestUser('Normal User', 'normal@trustvault.test');
      const adminSession = await registerTestUser('Admin User', 'admin-test@trustvault.test');

      await UserModel.updateOne(
        { _id: new mongoose.Types.ObjectId(adminSession.user.id) },
        { $set: { role: UserRole.ADMIN } }
      );

      const usersRes = await adminSession.agent.get('/api/admin/users');
      expect(usersRes.status).toBe(200);
      expect(usersRes.body.users.length).toBe(2);
      expect(usersRes.body.users[0].passwordHash).toBeUndefined();

      expect((await adminSession.agent.get('/api/admin/documents')).status).toBe(200);
      expect((await adminSession.agent.get('/api/admin/audit')).status).toBe(200);

      // Normal user cannot call admin endpoints
      expect((await userA.agent.get('/api/admin/audit')).status).toBe(403);

      const adminLogs = await AuditLogModel.find({ action: 'ADMIN_ACTION' }).lean();
      expect(adminLogs.length).toBeGreaterThanOrEqual(3);

      const verifyRes = await adminSession.agent.get('/api/audit/verify');
      expect(verifyRes.body.verification.valid).toBe(true);
    });

    it('handles allowed and disallowed CORS preflight requests cleanly without HTTP 500', async () => {
      const allowedPre = await request(app)
        .options('/api/auth/login')
        .set('Origin', 'https://frontend-rho-lake-61.vercel.app')
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'Content-Type, X-CSRF-Token');
      expect(allowedPre.status).toBe(204);
      expect(allowedPre.headers['access-control-allow-origin']).toBe(
        'https://frontend-rho-lake-61.vercel.app'
      );
      expect(allowedPre.headers['access-control-allow-credentials']).toBe('true');

      const blockedPre = await request(app)
        .options('/api/auth/login')
        .set('Origin', 'https://evil-attacker.vercel.app')
        .set('Access-Control-Request-Method', 'POST');
      expect(blockedPre.status).toBeLessThan(500);
      expect(blockedPre.headers['access-control-allow-origin']).toBeUndefined();

      const previewPre = await request(app)
        .options('/api/auth/login')
        .set('Origin', 'https://frontend-git-main-shanmukh2396s-projects.vercel.app')
        .set('Access-Control-Request-Method', 'POST');
      expect(previewPre.status).toBe(204);
      expect(previewPre.headers['access-control-allow-origin']).toBe(
        'https://frontend-git-main-shanmukh2396s-projects.vercel.app'
      );
    });

    it('returns 200 authenticated:false on /api/auth/session when logged out while keeping /api/auth/me 401', async () => {
      const anonSession = await request(app).get('/api/auth/session');
      expect(anonSession.status).toBe(200);
      expect(anonSession.body.authenticated).toBe(false);
      expect(anonSession.body.user).toBeNull();

      const anonMe = await request(app).get('/api/auth/me');
      expect(anonMe.status).toBe(401);

      const user = await registerTestUser('Session Check', 'sesscheck@trustvault.test');
      const activeSession = await user.agent.get('/api/auth/session');
      expect(activeSession.status).toBe(200);
      expect(activeSession.body.authenticated).toBe(true);
      expect(activeSession.body.user.email).toBe('sesscheck@trustvault.test');
    });

    it('changes password securely, invalidates other sessions, rotates current session, audits event, and enforces validation', async () => {
      const oldPassword = 'OldStrong!Password2026';
      const newPassword = 'NewStrong!Password2027';

      const userA = await registerTestUser('Alice Pw', 'alice-pw@trustvault.test', oldPassword);
      const userB = await registerTestUser('Bob Pw', 'bob-pw@trustvault.test', oldPassword);

      // Second active session for User A (Device 2)
      const device2 = request.agent(app);
      const dev2Login = await device2.post('/api/auth/login').send({
        email: userA.user.email,
        password: oldPassword,
      });
      expect(dev2Login.status).toBe(200);

      // Unauthenticated request fails with 401
      const unauthChange = await request(app)
        .patch('/api/auth/change-password')
        .send({ currentPassword: oldPassword, newPassword });
      expect(unauthChange.status).toBe(401);

      // Missing CSRF token fails with 403
      const noCsrfChange = await userA.agent
        .patch('/api/auth/change-password')
        .send({ currentPassword: oldPassword, newPassword });
      expect(noCsrfChange.status).toBe(403);

      // Incorrect current password fails with 401
      const wrongCurrent = await userA.agent
        .patch('/api/auth/change-password')
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ currentPassword: 'WrongCurrent!2026', newPassword });
      expect(wrongCurrent.status).toBe(401);

      // Identical new password fails with 400
      const identical = await userA.agent
        .patch('/api/auth/change-password')
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ currentPassword: oldPassword, newPassword: oldPassword });
      expect(identical.status).toBe(400);

      // Weak new password fails with 400
      const weak = await userA.agent
        .patch('/api/auth/change-password')
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ currentPassword: oldPassword, newPassword: 'weak' });
      expect(weak.status).toBe(400);

      // Empty fields fail with 400
      const empty = await userA.agent
        .patch('/api/auth/change-password')
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ currentPassword: '', newPassword: '' });
      expect(empty.status).toBe(400);

      // Mismatched confirmPassword fails with 400
      const mismatch = await userA.agent
        .patch('/api/auth/change-password')
        .set('X-CSRF-Token', userA.csrfToken)
        .send({
          currentPassword: oldPassword,
          newPassword,
          confirmPassword: 'Different!Password2027',
        });
      expect(mismatch.status).toBe(400);

      // Attempt to pass another userId in body only changes authenticated User A
      const successRes = await userA.agent
        .patch('/api/auth/change-password')
        .set('X-CSRF-Token', userA.csrfToken)
        .send({
          userId: userB.user.id,
          currentPassword: oldPassword,
          newPassword,
          confirmPassword: newPassword,
        });
      expect(successRes.status).toBe(200);
      expect(successRes.body.passwordHash).toBeUndefined();
      expect(successRes.body.csrfToken).toBeTruthy();
      expect(successRes.body.csrfToken).not.toBe(userA.csrfToken);

      // Profile update still works with rotated session + new CSRF token
      const profileRes = await userA.agent
        .patch('/api/auth/profile')
        .set('X-CSRF-Token', successRes.body.csrfToken)
        .send({ name: 'Alice Updated' });
      expect(profileRes.status).toBe(200);
      expect(profileRes.body.user.name).toBe('Alice Updated');

      // Device 2 session was invalidated
      expect((await device2.get('/api/auth/me')).status).toBe(401);

      // Old password no longer works for User A
      const oldPwLogin = await request(app).post('/api/auth/login').send({
        email: userA.user.email,
        password: oldPassword,
      });
      expect(oldPwLogin.status).toBe(401);

      // New password works for User A
      const newPwLogin = await request(app).post('/api/auth/login').send({
        email: userA.user.email,
        password: newPassword,
      });
      expect(newPwLogin.status).toBe(200);

      // User B's password was NOT altered by User A's body userId attempt
      const bobLogin = await request(app).post('/api/auth/login').send({
        email: userB.user.email,
        password: oldPassword,
      });
      expect(bobLogin.status).toBe(200);

      // Audit log recorded PASSWORD_CHANGED without storing plaintext passwords, chain intact
      const pwLogs = await AuditLogModel.find({ action: 'PASSWORD_CHANGED' }).lean();
      expect(pwLogs).toHaveLength(1);
      expect(JSON.stringify(pwLogs[0].metadata)).not.toContain(oldPassword);
      expect(JSON.stringify(pwLogs[0].metadata)).not.toContain(newPassword);

      const verifyRes = await userA.agent.get('/api/audit/verify');
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.verification.valid).toBe(true);
    });

    it('rate limits repeated change-password attempts (HTTP 429)', async () => {
      const strictApp = createApp({ loginMaxAttempts: 2, apiMaxRequests: 1000 });
      const agent = request.agent(strictApp);
      const reg = await agent.post('/api/auth/register').send({
        name: 'Rate Tester',
        email: 'pwrate@trustvault.test',
        password: 'Strong!Password2026',
        confirmPassword: 'Strong!Password2026',
      });
      expect(reg.status).toBe(201);

      for (let i = 0; i < 2; i += 1) {
        const res = await agent
          .patch('/api/auth/change-password')
          .set('X-CSRF-Token', reg.body.csrfToken)
          .send({
            currentPassword: 'Wrong!Password2026',
            newPassword: 'NewStrong!Password2027',
          });
        expect(res.status).toBe(401);
      }

      const limited = await agent
        .patch('/api/auth/change-password')
        .set('X-CSRF-Token', reg.body.csrfToken)
        .send({
          currentPassword: 'Wrong!Password2026',
          newPassword: 'NewStrong!Password2027',
        });
      expect(limited.status).toBe(429);
    });
  });
});
