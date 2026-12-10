**1st Prompt Used:**
# MASTER PROMPT: BUILD TRUSTVAULT – SECURE DOCUMENT SHARING SYSTEM

Act as a senior full-stack software engineer, cybersecurity architect, UI/UX designer, and application security tester.

Build a complete, production-quality web application named **TrustVault**, a secure document-sharing platform that allows users to upload confidential documents, share them with specific users, assign permissions, revoke access immediately, and maintain a tamper-evident audit trail.

This is a security-focused application. Security is more important than visual appearance. Do not create a frontend-only prototype. Implement a fully functional application with real backend APIs, database persistence, authentication, file storage, and server-side authorization.

## 1.1 TECHNOLOGY STACK

Use the following technologies:

Frontend:
- React.js with TypeScript
- Vite
- Tailwind CSS
- Shadcn/UI components
- Lucide React icons
- Axios or Fetch API

Backend:
- Node.js
- Express.js
- TypeScript
- REST API architecture

Database:
- PostgreSQL
- Prisma ORM

Authentication:
- Secure password hashing using Argon2id or bcrypt
- Server-side session management
- HTTP-only, Secure, SameSite cookies
- CSRF protection for state-changing requests

File Storage:
- Private object storage or private server-side storage
- Never expose the storage directory publicly
- Use randomized storage keys instead of original filenames
- Files must only be served through authenticated backend endpoints

Security:
- Helmet.js
- Rate limiting
- Input validation using Zod
- Role-based access control
- Server-side permission checks
- Cryptographic SHA-256 hashing for audit-log integrity

Deployment:
- Frontend: Vercel
- Backend: Render or Railway
- Database: PostgreSQL through Supabase, Neon, or another managed PostgreSQL provider
- File storage: Private S3-compatible object storage

Use environment variables for all secrets and credentials.

## 1.2 APPLICATION DESIGN

Create a modern, professional cybersecurity-themed interface.

Design style:
- Dark navy background
- White and light-gray surfaces
- Blue and violet accent colors
- Clean typography
- Modern dashboard cards
- Rounded corners
- Subtle shadows
- Smooth transitions
- Responsive layout for desktop, tablet, and mobile

Application name: TrustVault

Tagline:
"Your Documents. Your Control. Your Security."

Create the following pages:

1. Landing Page
2. Register Page
3. Login Page
4. Dashboard
5. My Documents
6. Shared With Me
7. Upload Document
8. Document Details
9. Manage Sharing
10. Audit Logs
11. User Profile
12. Admin Dashboard

## 1.3 AUTHENTICATION SYSTEM

Implement complete registration and login functionality.

Registration fields:
- Full name
- Email address
- Password
- Confirm password

Requirements:
- Validate email addresses.
- Enforce strong password requirements.
- Hash passwords using Argon2id.
- Never store plaintext passwords.
- Prevent duplicate email registration.
- Implement secure session handling.
- Regenerate the session identifier after login.
- Implement logout.
- Implement session expiration.
- Protect authenticated routes.
- Add login rate limiting.
- Record successful and failed login attempts in the security audit log.

Users must not be able to access protected resources without an authenticated session.

## 1.4 DOCUMENT UPLOAD

Allow authenticated users to upload documents.

Supported formats:
- PDF
- DOC
- DOCX
- TXT
- XLS
- XLSX
- PNG
- JPG
- JPEG

Features:
- Drag-and-drop upload.
- File selection.
- File size validation.
- File type validation.
- Upload progress indicator.
- Document title.
- Optional description.

Each uploaded document must contain:

- Document ID
- Owner ID
- Original filename
- Randomized storage key
- MIME type
- File size
- SHA-256 file checksum
- Upload timestamp

IMPORTANT SECURITY REQUIREMENT:

Every uploaded document must be private by default.

Only its owner can access it until explicit sharing permissions are granted.

Do not create public file URLs.

Do not store confidential files in a publicly accessible folder.

Validate file signatures, not just extensions or browser-supplied MIME types. Generate storage keys independently of user-supplied filenames.

## 1.5 DOCUMENT SHARING SYSTEM

Implement document sharing between registered users.

The document owner must be able to:

- Search for users by email.
- Select a recipient.
- Select a permission level.
- Grant access.
- View existing permissions.
- Change permissions.
- Revoke permissions.

Permission levels:

VIEW:
- User can preview or open the document.
- User cannot download the original document.
- User cannot modify or delete the document.

DOWNLOAD:
- User can preview the document.
- User can download the original document.
- User cannot modify or delete the document.

OWNER:
- Full control over the document.
- Can view, download, share, revoke, and delete.

ADMIN:
- Administrative privileges according to an explicitly defined admin authorization policy.

Store sharing permissions in a database table containing:

- Share ID
- Document ID
- Owner ID
- Recipient ID
- Permission level
- Created timestamp
- Updated timestamp
- Revocation timestamp or active status

Only the document owner or an authorized administrator can create, modify, or revoke sharing permissions.

Never trust the user ID, document ID, role, or permission supplied by the frontend.

## 1.6 SERVER-SIDE ACCESS CONTROL – MOST IMPORTANT

Implement centralized authorization middleware and service-layer permission checks.

Every document access request must verify:

1. The user has a valid authenticated session.
2. The document exists.
3. The user is the document owner OR has an active sharing permission.
4. The requested operation is allowed by the permission level.
5. The permission has not been revoked.

Implement a centralized authorization function similar to:

authorizeDocumentAccess(userId, documentId, action)

Supported actions:
- VIEW
- DOWNLOAD
- SHARE
- REVOKE
- DELETE

Authorization logic:

OWNER:
Allow all permitted owner operations.

ACTIVE VIEW SHARE:
Allow VIEW only.

ACTIVE DOWNLOAD SHARE:
Allow VIEW and DOWNLOAD.

REVOKED SHARE:
Deny all shared-user access.

UNAUTHORIZED USER:
Deny all access.

ADMIN:
Allow only explicitly authorized administrative operations, with every administrative action audited.

Return HTTP 403 for insufficient permissions and avoid leaking document information to unauthorized users.

CRITICAL:
Never rely on frontend checks, hidden buttons, React route guards, or client-side document IDs for security.

Authorization must happen on the backend for every single document request.

## 1.7 IMMEDIATE ACCESS REVOCATION

Implement immediate revocation.

When an owner revokes a user's access:

- Update the sharing permission in PostgreSQL.
- Mark the permission inactive or set its revocation timestamp.
- Record exactly one revoke audit event.
- Reject all subsequent requests from that user.

IMPORTANT:

Do not use long-lived public URLs, permanent download links, or reusable bearer tokens that bypass authorization.

Do not rely on cached permissions.

Revalidate authorization against the current database state on every document access request.

Use private storage and authenticated streaming endpoints.

If temporary signed storage URLs are used internally, do not expose long-lived URLs to clients. Prefer backend streaming so that revocation is enforced on each new request.

Already downloaded copies cannot be remotely recalled. Clearly distinguish this limitation from revoking future server access.

## 1.8 SECURE DOCUMENT VIEWER

Create a document viewer.

Requirements:
- Display PDF documents through a secure authenticated backend endpoint.
- Allow authorized image and text previews.
- Do not expose raw storage paths.
- Do not use public static file hosting.
- Do not embed unrestricted permanent file URLs.

For VIEW permission:
- Show the document preview.
- Hide download controls.
- Refuse direct download API requests with HTTP 403.

For DOWNLOAD permission:
- Show the preview.
- Enable download.

For OWNER:
- Show preview and download options.

IMPORTANT:
The backend must independently enforce these restrictions even if someone manually calls the API.

## 1.9 AUDIT LOGGING SYSTEM – CRITICAL

Create a security audit logging system.

Record the following events:

- USER_REGISTERED
- LOGIN_SUCCESS
- LOGIN_FAILED
- LOGOUT
- DOCUMENT_UPLOADED
- DOCUMENT_VIEWED
- DOCUMENT_DOWNLOADED
- DOCUMENT_SHARED
- PERMISSION_CHANGED
- ACCESS_REVOKED
- ACCESS_DENIED
- DOCUMENT_DELETED

Each audit record must contain:

- Audit ID
- Actor user ID
- Action
- Document ID (nullable for account-level events)
- Target user ID where applicable
- Timestamp in UTC
- Relevant request metadata
- Previous record hash
- Current record hash

Implement a cryptographic hash chain.

Example:

current_hash = SHA256(
    previous_hash +
    canonicalized_audit_event_data
)

The first record must use a defined genesis hash.

IMPORTANT AUDIT SECURITY:

- Audit entries must be append-only.
- Do not implement UPDATE or DELETE operations for audit records.
- Prevent ordinary application users from modifying audit entries.
- Use a separate database role or restricted database permissions for audit insertion and reading.
- Use database transactions for security-sensitive state changes and their audit entries.
- Ensure concurrent audit writes cannot produce broken hash chains.
- Provide a verification function that checks the entire chain for integrity.
- Report verification failures clearly.
- Do not claim that a hash chain alone prevents a privileged database administrator from rewriting the entire chain. For stronger protection, periodically anchor signed chain checkpoints outside the database.

Every security-relevant operation must generate exactly one corresponding primary audit event.

Avoid duplicate events caused by frontend requests, middleware duplication, or retries. Use a reliable transaction/outbox or idempotency strategy.

If the audit write fails, fail closed for security-sensitive state changes rather than silently performing unaudited actions.

## 1.10 AUDIT LOG DASHBOARD

Create an audit dashboard for owners and administrators.

Display:
- Actor
- Action
- Document
- Target user
- Timestamp
- Integrity status

Features:
- Search audit events.
- Filter by action.
- Filter by document.
- Filter by date range.
- View detailed event information.
- Verify hash-chain integrity.
- Display a clear warning if integrity verification fails.

Owners can view audit logs for documents they own.

Administrators can view audit logs according to their authorized scope.

Ordinary users must not access another owner's audit history.

Never provide edit or delete controls for audit entries.

## 1.11 DASHBOARD

Create a professional dashboard with the following statistics:

- Total documents owned
- Documents shared with others
- Documents shared with me
- Active sharing permissions
- Revoked permissions
- Recent document activity

Include:
- Recent uploads
- Recent shared documents
- Recent audit events
- Quick upload button
- Quick share button

All statistics must come from real database queries.

Do not use hardcoded demonstration values in production.

## 1.12 MY DOCUMENTS

Create a document listing page.

Show:
- Document name
- File type
- Upload date
- File size
- Number of active recipients
- Sharing status
- Actions

Actions:
- View
- Download
- Share
- Manage permissions
- Delete

Only owners can manage their documents.

## 1.13 SHARED WITH ME

Create a page displaying documents shared with the authenticated user.

Show:
- Document name
- Owner
- Permission level
- Shared date
- Current access status

Actions:
- View if VIEW or DOWNLOAD permission exists.
- Download only if DOWNLOAD permission exists.

All document operations must be verified by the backend.

Revoked documents must no longer appear as accessible and must return an authorization error if accessed through an old URL or ID.

## 1.14 ADMIN DASHBOARD

Create an admin dashboard.

Admin features:
- View registered users.
- View document metadata.
- Monitor sharing activities.
- View security audit events.
- Verify audit integrity.
- Monitor denied access attempts.

Do not make administrators automatically able to impersonate users.

Define and enforce administrative permissions explicitly.

Every privileged administrative operation must be audited.

## 1.15 DATABASE DESIGN

Create normalized PostgreSQL tables.

Required tables:

USERS:
- id
- name
- email
- password_hash
- role
- created_at
- updated_at

SESSIONS:
- id
- user_id
- session_token_hash
- expires_at
- created_at

DOCUMENTS:
- id
- owner_id
- title
- original_filename
- storage_key
- mime_type
- file_size
- checksum
- created_at
- updated_at

SHARES:
- id
- document_id
- owner_id
- recipient_id
- permission
- created_at
- updated_at
- revoked_at

AUDIT_LOGS:
- id
- actor_id
- action
- document_id
- target_user_id
- timestamp
- metadata
- previous_hash
- current_hash

Add appropriate:
- Foreign keys
- Unique constraints
- Indexes
- Cascading behavior where safe
- Database access restrictions

Do not cascade-delete audit history when deleting users or documents.

Preserve audit history using immutable identifiers and nullable historical references where necessary.

## 1.16 REST API ENDPOINTS

Authentication:
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET /api/auth/me

Documents:
POST /api/documents/upload
GET /api/documents/owned
GET /api/documents/shared-with-me
GET /api/documents/:id
GET /api/documents/:id/view
GET /api/documents/:id/download
DELETE /api/documents/:id

Sharing:
POST /api/documents/:id/share
GET /api/documents/:id/shares
PATCH /api/documents/:id/shares/:shareId
DELETE /api/documents/:id/shares/:shareId

Audit:
GET /api/audit/my-documents
GET /api/audit/document/:id
GET /api/audit/verify

Admin:
GET /api/admin/users
GET /api/admin/documents
GET /api/admin/audit

Implement authentication and authorization middleware for all protected endpoints.

Validate request parameters and bodies using Zod.

Never expose storage keys, password hashes, session tokens, or internal secrets in API responses.

## 1.17 SECURITY TESTING – HARD GATE

Write automated backend integration tests using Jest or Vitest and Supertest.

Test all of the following.

G1 – NO UNAUTHORIZED ACCESS

Test:
- User A uploads a private document.
- User B attempts to access it.
- User B attempts to download it.
- User B changes the document ID in the API URL.
- User B manually calls the backend endpoint.
- User B attempts to access another user's document using an old URL.

Expected:
All unauthorized requests fail.

G2 – IMMEDIATE REVOCATION

Test:
- User A uploads a document.
- User A shares it with User B.
- User B successfully accesses it.
- User A revokes User B's permission.
- User B retries the same view URL.
- User B retries the same download URL.
- User B retries using the same document ID.

Expected:
Every subsequent request is denied.

G3 – PERMISSION ENFORCEMENT

Test:
- Share a document with VIEW permission.
- Attempt to preview.
- Attempt to download through the API directly.
- Upgrade permission to DOWNLOAD.
- Attempt download again.

Expected:
VIEW allows preview but denies download.
DOWNLOAD allows preview and download.

G4 – OWNER AUTHORIZATION

Test:
- User B attempts to share User A's document.
- User B attempts to revoke User C's permission.
- User B attempts to delete User A's document.
- User B attempts to change document permissions.

Expected:
Every operation is denied.

G5 – AUDIT INTEGRITY

Test:
- Upload a document.
- Share it.
- View it.
- Download it.
- Revoke access.
- Login and logout.

Expected:
Exactly one corresponding audit event is recorded per successful action.
Audit records contain actor, action, document where applicable, and timestamp.
Audit entries cannot be updated or deleted through the application.
Hash-chain verification succeeds.
Tampering with an audit record causes verification to fail.

Also test:
- Invalid authentication.
- Expired sessions.
- CSRF attacks.
- SQL injection.
- File upload validation.
- Oversized files.
- MIME type spoofing.
- Rate limiting.
- Session fixation.
- Concurrent revocation and download requests.

Do not consider the application complete until all security tests pass.

## 1.18 THREATS.MD DOCUMENT

Create a file named THREATS.md.

Include:

1. System architecture.
2. Assets requiring protection.
3. Security boundaries.
4. Threat actors.
5. Attack surfaces.
6. Threat modeling using STRIDE.
7. Broken access control threats.
8. Insecure direct object reference (IDOR).
9. Permission escalation.
10. Revoked access and stale links.
11. Session theft and fixation.
12. CSRF and XSS.
13. SQL injection.
14. Malicious file uploads.
15. Audit-log tampering.
16. Insider threats.
17. Database compromise.
18. Mitigation strategies.
19. Automated tests proving each mitigation.
20. Known limitations.

Include a threat-to-test mapping table.

Do not claim that a mitigation exists unless it is implemented and tested.

## 1.19 PROMPTS.MD DOCUMENT

Create PROMPTS.md documenting the AI-assisted development process.

Include:
- Initial architecture prompt.
- Frontend development prompts.
- Backend implementation prompts.
- Authentication prompts.
- Authorization prompts.
- File storage prompts.
- Audit logging prompts.
- Security testing prompts.
- Deployment prompts.

For each important AI-generated component, document:

1. What was requested.
2. What the AI initially generated incorrectly.
3. Why it was insecure or incorrect.
4. What changes were made.
5. How the fix was tested.

IMPORTANT:
Do not fabricate AI mistakes or claim tests were run when they were not. Maintain this document throughout development using actual observations.

## 1.20 UI/UX DETAILS

Landing page:
- TrustVault logo.
- Hero heading: "Securely Share What Matters."
- Subtitle explaining secure document sharing and access control.
- Get Started button.
- Login button.
- Feature cards describing encryption, access control, revocation, and audit logging.

Dashboard:
- Sidebar navigation.
- Top navigation bar.
- User profile menu.
- Statistics cards.
- Recent activity.

Upload:
- Drag-and-drop area.
- File information.
- Upload button.
- Upload success message.

Sharing:
- Recipient search.
- Permission dropdown.
- Share button.
- Existing recipients table.
- Revoke access button.

Audit:
- Timeline or table layout.
- Action badges.
- Timestamps.
- Integrity verification status.

Ensure the application is responsive and accessible.

## 1.21 DEVELOPMENT REQUIREMENTS

Generate a clean, maintainable project structure.

Separate:
- Frontend components.
- Backend controllers.
- Backend services.
- Authentication middleware.
- Authorization middleware.
- Database models.
- Validation schemas.
- Audit services.
- File storage services.
- Integration tests.

Include:
- Complete source code.
- Prisma schema.
- Database migrations.
- Seed script for development.
- .env.example.
- README.md.
- THREATS.md.
- PROMPTS.md.
- Automated test suite.

Do not use fake authentication.
Do not use mock APIs.
Do not store permissions only in local storage.
Do not use hardcoded user accounts in production.
Do not use fake audit events.
Do not use public document storage.
Do not leave critical security features as TODO comments.

## 1.22 DEPLOYMENT

Deploy the actual application.

Configure:
- Production frontend.
- Production backend.
- Managed PostgreSQL.
- Private file storage.
- HTTPS.
- Secure cookies.
- Environment variables.
- Database migrations.
- Production logging.
- Health-check endpoint.

Test the deployed application using at least two separate user accounts.

Verify that:
- User A cannot access User B's private documents.
- Shared users can only perform their permitted actions.
- Revocation blocks future requests immediately.
- Audit events are recorded.
- Audit integrity verification succeeds.

Do not claim successful deployment until the public URL has been tested.

## 1.23 FINAL DELIVERABLES

Provide:

1. Working deployed application with public URL.
2. Private GitHub repository URL.
3. Complete source code.
4. THREATS.md.
5. PROMPTS.md.
6. Database schema and migrations.
7. Automated security tests.
8. Test execution report.
9. Deployment instructions.
10. Submission form details.

Keep the GitHub repository private until the submission deadline. Make it public only when authorized.

## FINAL INSTRUCTION

Prioritize the five hard-gate security guarantees over visual design.

The application must enforce authorization on the backend for every document access.

Revocation must immediately invalidate all future access requests.

Audit logs must be append-only and cryptographically tamper-evident.

Do not stop after generating frontend screens. Build, run, test, debug, and deploy the complete application.

If any security test fails, fix the underlying issue and rerun the test.

At the end, provide the actual deployed URL, repository URL, test results, and any remaining limitations.

**Build TrustVault as a real, secure, end-to-end working application — not a demonstration prototype.**

**2nd Prompt Used:**
give me the execution steps in a readme file

**3rd Prompt Used:**
I want to migrate my existing TrustVault application from PostgreSQL and Prisma ORM to MongoDB using MongoDB Atlas and Mongoose.

Important instructions:

1. Inspect the entire existing project before making changes.
2. Replace PostgreSQL-specific database integration with MongoDB.
3. Remove Prisma dependencies and configuration only after confirming they are no longer required.
4. Install and configure Mongoose.
5. Create MongoDB schemas and models for:
   - Users
   - Sessions
   - Documents
   - Shares
   - AuditLogs
6. Update all controllers, services, middleware, API endpoints, and database queries to use Mongoose.
7. Preserve all existing frontend functionality.
8. Preserve authentication, secure sessions, password hashing, and role-based access control.
9. Preserve strict server-side document authorization.
10. Ensure VIEW permission cannot download documents.
11. Ensure revoked permissions immediately block all future document access.
12. Preserve append-only, cryptographically hash-chained audit logging.
13. Implement concurrency-safe audit-chain writes using MongoDB transactions where supported, with an appropriate replica-set deployment.
14. Ensure each security-relevant operation generates exactly one audit event.
15. Never expose public document storage URLs.
16. Preserve all G1–G5 security guarantees.
17. Rewrite the existing automated security tests for MongoDB.
18. Add tests for unauthorized document access, immediate revocation, permission enforcement, ownership restrictions, and audit integrity.
19. Update .env.example, README.md, deployment configuration, and THREATS.md.
20. Update PROMPTS.md with the actual migration process and any real issues encountered.

Use MongoDB indexes and schema validation where appropriate.

Do not weaken security to simplify the migration.

Do not leave PostgreSQL or Prisma references in active application code or deployment configuration.

Run the complete test suite and fix all failures before declaring the migration complete.

Do not claim that the application is secure or deployed until the relevant tests and deployment have actually been verified.

**4th Prompt Used:**
# TRUSTVAULT – ENVIRONMENT CONFIGURATION AND MONGODB INTEGRATION

Act as an expert full-stack developer, backend architect, and application security engineer.

I am developing a project called TRUSTVAULT, a secure document-sharing application.

IMPORTANT PROJECT STATUS:
- PostgreSQL has already been removed.
- MongoDB Atlas has already been integrated into the project.
- MongoDB database setup has already been added.
- The existing frontend and backend must be preserved.
- I want to continue development using Google Antigravity.

Your first task is to inspect the complete existing project structure and understand the current implementation before modifying anything.

DO NOT recreate the project.
DO NOT delete working code.
DO NOT unnecessarily change the existing UI.
DO NOT introduce PostgreSQL or Prisma again.

# TASK 1: CONFIGURE ENVIRONMENT VARIABLES

Inspect the project and identify:
- Frontend directory.
- Backend directory.
- Existing .env files.
- Existing database configuration.
- Existing authentication configuration.
- Existing file storage configuration.

Create or update the backend .env file.

Configure the following environment variables:

NODE_ENV=development

PORT=5000

MONGODB_URI=mongodb+srv://shanmukhatsvv_db_user:HiV7Me6b9itvHePQ@cluster0.qxobrj5.mongodb.net/


SESSION_SECRET=GENERATE_A_STRONG_RANDOM_SECRET

JWT_SECRET=GENERATE_A_DIFFERENT_STRONG_RANDOM_SECRET

FRONTEND_URL=http://localhost:5173

MAX_FILE_SIZE=10485760

ALLOWED_ORIGINS=http://localhost:5173

IMPORTANT:
1. Replace YOUR_NEW_PASSWORD with the newly rotated MongoDB Atlas database password.
2. Generate strong random session and JWT secrets.
3. Never expose secrets in frontend variables.
4. Never hardcode credentials in source code.
5. Do not print the complete MongoDB connection string in terminal logs.
6. Add .env to .gitignore.
7. Create or update .env.example with placeholder values only.
8. Do not commit real credentials to GitHub.

Do not enable JWT authentication unnecessarily if the existing application uses secure server-side sessions. Preserve the existing authentication architecture and configure only the secrets actually required.

# TASK 2: VERIFY MONGODB CONNECTION

Inspect the existing Mongoose database connection implementation.

Ensure:
- MongoDB Atlas connects successfully.
- The database name is trustvault.
- Connection failures are handled properly.
- The backend waits for database connection before accepting requests.
- Graceful shutdown is implemented.
- Database connection logs do not reveal credentials.

Create or verify:

GET /api/health

Expected response:

{
  "success": true,
  "application": "TrustVault",
  "database": "connected"
}

Do not return internal credentials or sensitive infrastructure information.

# TASK 3: VERIFY DATABASE MODELS

Inspect and implement the following MongoDB models if they do not already exist:

1. User
2. Session
3. Document
4. Share
5. AuditLog

Ensure proper:
- Schema validation.
- Unique indexes.
- MongoDB ObjectId references.
- Timestamps.
- Permission validation.
- Database indexes.

Avoid creating duplicate models if they already exist.

# TASK 4: VERIFY AUTHENTICATION

Ensure:
- User registration works.
- Login works.
- Passwords are securely hashed using Argon2id or bcrypt.
- Passwords are never stored in plaintext.
- Secure HTTP-only cookies are used.
- Sessions expire correctly.
- Logout invalidates the server-side session.
- CSRF protection is enabled for cookie-authenticated state-changing requests.
- Login rate limiting is implemented.

Do not store authentication secrets in localStorage.

# TASK 5: VERIFY DOCUMENT STORAGE

Ensure uploaded documents are stored privately.

Requirements:
- Validate actual file types and signatures.
- Restrict file sizes.
- Generate random storage keys.
- Calculate SHA-256 checksums.
- Store metadata in MongoDB.
- Never expose local storage directories publicly.
- Never create permanent public document links.

Documents must remain private until explicitly shared.

# TASK 6: VERIFY AUTHORIZATION

Implement server-side authorization for every document operation.

Permission levels:

OWNER:
Full control.

VIEW:
Can view but cannot download.

DOWNLOAD:
Can view and download.

REVOKED:
Cannot view or download.

UNAUTHORIZED:
Cannot access.

Only document owners or explicitly authorized administrators can share, revoke, or delete documents.

Check permissions against the current MongoDB database state on every access request.

Do not trust frontend permission checks.

# TASK 7: VERIFY IMMEDIATE REVOCATION

When access is revoked:
- Update the sharing record.
- Record revocation timestamp.
- Write an audit event.
- Immediately reject subsequent requests.

Old document IDs, URLs, and reusable tokens must not bypass revocation.

Do not rely on cached authorization.

# TASK 8: VERIFY AUDIT LOGGING

Implement or inspect the existing append-only audit logging system.

Record:
- Registration.
- Login success.
- Login failure.
- Logout.
- Document upload.
- Document view.
- Document download.
- Document sharing.
- Permission changes.
- Access revocation.
- Document deletion.
- Access denial.

Each event must include:
- Actor ID.
- Action.
- Document ID where applicable.
- Target user where applicable.
- UTC timestamp.
- Previous hash.
- Current hash.

Use SHA-256 hash chaining.

Ensure concurrency-safe audit writes and atomic database transactions for security-sensitive operations.

Do not allow audit modification or deletion through application APIs.

# TASK 9: VERIFY ENVIRONMENT AND APPLICATION STARTUP

Inspect package.json and identify the correct frontend and backend startup commands.

Ensure:
- All required dependencies are installed.
- Environment variables load correctly.
- MongoDB connection succeeds.
- Backend starts without errors.
- Frontend starts without errors.
- Frontend API requests reach the backend.
- CORS is configured correctly.
- Cookies work across the local development setup.

Do not assume the project uses a particular directory structure. Discover it first.

# TASK 10: SECURITY TESTING

Run integration tests for:

G1:
Unauthorized users cannot access private documents.

G2:
Revoked users cannot access documents through old URLs or IDs.

G3:
VIEW users cannot download documents through direct API calls.

G4:
Non-owners cannot share, revoke, or delete another user's documents.

G5:
All required security events are recorded exactly once and audit-chain tampering is detectable.

Fix actual errors before reporting completion.

# TASK 11: FINAL REPORT

When finished, provide:

1. Files inspected.
2. Files created.
3. Files modified.
4. Environment variables configured.
5. MongoDB connection status.
6. Database model status.
7. Authentication status.
8. Document storage status.
9. Authorization status.
10. Audit logging status.
11. Security test results.
12. Commands required to run the application.

IMPORTANT:
Do not claim a feature works unless you have actually verified it.

Do not expose passwords or secrets in the final report.

Do not deploy until local integration and security tests are successful.

The objective is to make the existing TrustVault project fully functional using MongoDB Atlas without weakening any of the five mandatory security guarantees.

**5th Prompt Used:**
mongodb+srv://trustvault_user:trust_vault@<cluster>.mongodb.net/?retryWrites=true&w=majority
this i the new uri s change the mongo db uri and update the md files also

**6th Prompt Used:**
git init
git add README.md
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/shanmukh2396/TrustVault.git
git push -u origin main
add to the github and make sure the project ready for the deployment check the build errors

**7th Prompt Used:**
the deployed urls are 
rederurl: https://trustvault-i9k1.onrender.com
vercel url:https://frontend-rho-lake-61.vercel.app/
please fix the cors errors,jwt auth flow ,project need to work properly in the deployment and as well localhost and check the flow of authentication in the deployment and fix if any error occurs with out changing the remaining logic and add to the github

**8th Prompt Used:**
Failed to load resource: the server responded with a status of 401 ()
api/auth/register:1  Failed to load resource: the server responded with a status of 500 ()
when trying to sign in or login it is showing this so fix it and push the changes to github

**9th Prompt Used:**
Failed to load resource: the server responded with a status of 403 ()
index-DgDOBUWf.js:238 Uncaught (in promise) AxiosError: Request failed with status code 403
    at Fp (index-DgDOBUWf.js:70:11378)
    at XMLHttpRequest.q (index-DgDOBUWf.js:70:21097)
    at xr.request (index-DgDOBUWf.js:74:3216)
    at async index-DgDOBUWf.js:78:7629
    at async y (index-DgDOBUWf.js:238:1145)
api/documents/upload:1  Failed to load resource: the server responded with a status of 403 ()
api/documents/upload:1  Failed to load resource: the server responded with a status of 403 ()
solve this issue and push the changes to github

**10th Prompt Used:**
# Auvault – Complete UI Redesign, Testing and GitHub Deployment

Act as a senior full-stack developer, UI/UX designer, and GitHub workflow engineer.

I want you to redesign my existing project and transform it into a clean, modern, professional document-storage application named **Auvault**.

Your responsibility is not just to modify the UI. You must also test the complete application, fix any issues introduced by your changes, and push the verified changes to my existing GitHub repository.

**IMPORTANT: Do not create a new project or repository. Work directly with my existing project and GitHub repository.**

## 1. Inspect the Existing Project

Before making changes:

- Inspect the entire project structure.
- Identify the frontend and backend frameworks.
- Identify existing components, routes, API integrations, and styling.
- Check the current Git branch and working tree.
- Inspect the existing GitHub remote.
- Identify existing uncommitted changes and preserve them.
- Understand the MongoDB integration and existing authentication implementation.

Do not overwrite existing work or remove important functionality.

## 2. Change Project Branding to Auvault

- Change the application name to **Auvault** throughout the project.
- Update the browser title, navigation bar, sidebar, login, signup, dashboard, and other visible branding.
- Remove old project branding from the UI.
- Keep the name consistent across all pages.

## 3. Set the Supplied Logo

Use the first attached image as the official Auvault logo.

- Save it in the appropriate public assets folder.
- Use the actual supplied image.
- Maintain the original aspect ratio.
- Display it in the navbar, sidebar, login page, signup page, and other appropriate locations.
- Do not replace it with an emoji or a different icon.
- Ensure the image loads correctly in production.

## 4. Apply the Fresh Teal Colour Palette

Use this colour palette consistently throughout the application:

- Primary Teal: `#0F766E`
- Secondary Teal: `#14B8A6`
- Light Teal: `#CCFBF1`
- Background: `#F8FAFC`
- White: `#FFFFFF`
- Primary Text: `#0F172A`
- Secondary Text: `#64748B`
- Border: `#E2E8F0`
- Success: `#16A34A`
- Error: `#DC2626`

Use teal for primary buttons, active navigation items, links, and important actions.

Keep the overall appearance light, clean, and professional. Avoid excessive gradients, shadows, and decorative colours.

Create reusable theme variables instead of repeatedly hardcoding colours.

## 5. Make the Sidebar Fixed

The sidebar must remain in a constant position while navigating and scrolling.

Requirements:

- Fixed on the left side of the desktop viewport.
- Approximately 250px wide.
- Full viewport height.
- Sidebar content must not scroll with the main page.
- Only the main content area should scroll.
- Active navigation items should use the Fresh Teal colour.
- Keep the logo and navigation items properly aligned.
- Prevent overlap between the sidebar and main content.
- On mobile, convert it into a responsive collapsible drawer.

Keep existing navigation routes and features. Organize them clearly, such as:

- Dashboard
- My Documents
- Shared With Me
- Activity Logs
- Settings
- Logout

## 6. Redesign the Homepage

Use the second attached image as the layout reference.

Do not copy TeraBox branding, text, logo, mascot, or proprietary graphics.

Create an original Auvault homepage inspired by its clean layout.

### Header

- Auvault logo and name on the left.
- Simple navigation links on the right.
- Login and Sign Up buttons.
- White background.
- Responsive layout.

### Hero section

Use a two-column desktop layout.

Left side:

Main heading:

"Your Documents. Securely Stored."

Description:

"Store, manage, and share your important documents with confidence. A simple and secure space for everything that matters."

Buttons:

- Get Started
- Login

Right side:

- A clean illustration related to secure cloud document storage.
- Include documents, cloud storage, and a subtle security/shield concept.
- Use a balanced illustration that complements the heading.
- Do not use the TeraBox mascot.

### Homepage styling

- White background.
- Subtle light-teal decorative elements.
- Clean typography.
- Plenty of whitespace.
- Simple buttons.
- Minimal shadows.
- Responsive layout for desktop, tablet, and mobile.

## 7. Redesign All Existing Pages

Apply the same visual design to:

- Homepage
- Login
- Signup
- Dashboard
- My Documents
- Shared With Me
- Document Upload
- Document Preview
- Activity Logs
- Settings
- Error and empty states

Use simple cards, readable typography, consistent spacing, clear forms, subtle borders, and practical layouts.

Make the UI look naturally designed by a professional human designer.

Avoid generic AI-generated dashboard patterns, excessive gradients, glassmorphism, unnecessary animations, random decorations, oversized headings, and too many cards.

## 8. Preserve Existing Functionality and Security

Do not break or remove any existing backend functionality.

Preserve:

- MongoDB integration.
- User registration and login.
- Authentication and session handling.
- Document upload and storage.
- Private-by-default document access.
- Document sharing with registered users.
- View and download permissions.
- Server-side authorization.
- Immediate share revocation.
- Document deletion permissions.
- Audit and activity logging.
- Existing API endpoints.
- Frontend-backend integration.

Do not replace the database, bypass authentication, expose private document URLs, or replace actual API data with dummy data.

Only make backend changes when necessary, and explain them.

## 9. Testing Before GitHub Push

After implementing the redesign, perform the following checks.

### Frontend tests

- Install dependencies if required.
- Run the frontend build.
- Fix TypeScript and compilation errors.
- Check all pages and routes.
- Verify the logo.
- Verify the Fresh Teal palette.
- Verify the fixed sidebar.
- Check responsive layouts.
- Check all navigation links and buttons.
- Check the browser console for errors.

### Backend and integration tests

- Verify MongoDB connectivity.
- Test registration and login.
- Test session handling.
- Test document uploads.
- Test document viewing.
- Test sharing permissions.
- Test download permissions.
- Test revocation.
- Test unauthorized access.
- Test document deletion permissions.
- Verify audit logs.

### Security checks

Verify that:

- Unauthorized users cannot access private documents.
- VIEW permission does not allow downloading.
- DOWNLOAD permission allows viewing and downloading.
- Revoked users cannot make new document requests successfully.
- Non-owners cannot share, revoke, or delete documents.
- Required audit events are generated exactly once per logical action.

Run the existing automated test suite and add or update tests where necessary.

Do not claim that a test passed unless it was actually executed successfully.

## 10. GitHub Commit and Push – Mandatory

After all implementation and testing are complete, push the changes to my existing GitHub repository.

Follow this exact workflow:

### Step 1: Inspect Git

Run:

- `git status`
- `git branch --show-current`
- `git remote -v`

Check the existing branch and GitHub remote.

Do not create a new repository.

### Step 2: Protect Existing Work

- Do not overwrite unrelated uncommitted changes.
- Do not delete existing branches.
- Do not force-push.
- Do not rewrite Git history.
- Do not commit `.env` files, passwords, MongoDB credentials, API keys, session secrets, or other sensitive information.
- Ensure `.gitignore` properly excludes environment files, build outputs, dependencies, and sensitive files.
- Keep `.env.example` with placeholder values only.

### Step 3: Review Changes

Run:

- `git diff --check`
- `git status`
- Review the complete change summary.

Ensure only intended project changes are included.

### Step 4: Commit

If all tests and builds pass, stage the intended changes and create a meaningful commit.

Use this commit message:

`feat: redesign Auvault UI with Fresh Teal theme`

### Step 5: Push

Push the commit to the existing GitHub remote and the existing working branch.

Use the appropriate command based on the current branch, for example:

`git push origin <current-branch>`

If GitHub authentication is required, ask me to authenticate through the available Git credential manager or browser flow.

Never ask me to paste a GitHub password or personal access token into the chat or source code.

If the push is rejected because the remote has newer commits, inspect and safely reconcile the changes. Do not force-push.

If authentication, network access, or a repository permission prevents the push, explain the exact issue and provide the appropriate next step. Do not claim that the changes were pushed.

## 11. Final Report

After completing the work, provide:

1. Summary of the Auvault redesign.
2. Pages and components modified.
3. Logo asset location.
4. Fresh Teal theme implementation details.
5. Sidebar positioning and responsive behaviour.
6. Frontend build and test results.
7. Backend and security test results.
8. Git commit hash.
9. GitHub repository and branch.
10. Push status and any remaining issues.

## FINAL EXECUTION INSTRUCTION

Complete the work in this order:

**Inspect project → Implement redesign → Preserve functionality → Run tests → Fix errors → Review Git changes → Commit → Push to GitHub → Provide final report.**

Do not stop after creating a design or modifying a few components.

Do not push untested or broken changes.

Do not claim successful GitHub deployment without verifying the push result.

The final application must look simple, elegant, responsive, professional, and consistent with the Auvault brand.

**11th prompt used:**
Implement Change Password Feature in TrustVault – Secure Backend, Frontend, Testing, and GitHub Push

**Project:** TrustVault – Secure Document Sharing System

**Frontend:** https://frontend-rho-lake-61.vercel.app/

**Backend:** https://trustvault-i9k1.onrender.com

**GitHub:** https://github.com/shanmukh2396/TrustVault.git

**Branch:** `main`

### 1. Objective

Implement a fully functional **Change Password** feature in the existing TrustVault application.

Users must be able to securely change their current account password from the Profile or Account Settings page.

This must be a complete frontend and backend implementation, not just a UI design.

### 2. Frontend – Profile Page

Add a professional **Change Password** section to the existing Profile or Account Settings page.

Include these fields:

- Current Password
- New Password
- Confirm New Password

Requirements:

- Add show/hide password functionality for all fields.
- Add appropriate password visibility icons.
- Provide a Change Password button.
- Add a Cancel or Reset option.
- Display clear validation messages.
- Show a loading indicator while submitting.
- Display a success message when the password is changed.
- Display meaningful error messages when the operation fails.
- Maintain the existing TrustVault design system, Fresh Teal color palette, and light/dark mode.
- Make the layout responsive for desktop, tablet, and mobile.
- Do not disturb the existing profile page layout or other features.

### 3. Frontend Validation

Implement the following validations:

1. All three fields are required.
2. Current password must be provided.
3. New password must satisfy the application's password policy.
4. Confirm password must match the new password.
5. New password must not be identical to the current password.
6. Prevent duplicate submissions while a request is processing.
7. Clear sensitive password fields after a successful password change.

Display validation messages near the corresponding fields.

Use the existing password policy if one is already implemented. If not, introduce a reasonable minimum password length of 8 characters and appropriate strength requirements without breaking existing accounts.

### 4. Backend – Change Password API

Create a secure authenticated API endpoint following the existing backend architecture.

Suggested endpoint:

`PATCH /api/auth/change-password`

Expected request body:

```json
{
  "currentPassword": "current-password",
  "newPassword": "new-password"
}
```

Implementation requirements:

- Require an authenticated user.
- Identify the user from the verified authentication context, not from a user ID supplied by the frontend.
- Retrieve the user's existing account from MongoDB using Mongoose.
- Verify the current password using the existing password-hashing implementation.
- Reject incorrect current passwords.
- Hash the new password using the existing secure password-hashing mechanism.
- Update the password in MongoDB.
- Never store plain-text passwords.
- Never return password hashes in API responses.
- Validate all request fields on the backend.
- Prevent users from changing another user's password.
- Return appropriate HTTP status codes and safe error messages.

Suggested responses:

- `200` – Password changed successfully.
- `400` – Invalid request or password validation failure.
- `401` – Missing authentication or incorrect current password, following the existing API error conventions.
- `500` – Unexpected server error, without exposing internal details.

### 5. Authentication and Session Security

Ensure that the password change operation follows the existing authentication strategy.

If JWT authentication is used:

- Consider invalidating existing sessions or tokens after a password change.
- Implement token-version or session-revocation logic if supported by the current architecture.
- Require fresh authentication where appropriate.

If cookie-based sessions are used:

- Invalidate other active sessions according to the existing session-management design.
- Ensure the current session behaves correctly after the password change.

Additional security requirements:

- Do not log passwords or authentication secrets.
- Do not expose sensitive user information.
- Ensure the operation is protected against unauthorized access.
- Consider rate limiting password-change attempts.
- Ensure the old password stops working after a successful change.
- Ensure the new password works for subsequent login attempts.

Do not weaken existing authentication or authorization controls.

### 6. MongoDB Integration

Use the existing MongoDB Atlas and Mongoose implementation.

- Update the existing user document safely.
- Reuse the existing password hashing utilities.
- Do not create unnecessary duplicate user models.
- Do not store password history or additional sensitive information unless required by the existing architecture.
- Ensure password updates do not accidentally overwrite unrelated user fields.

If the project uses Mongoose middleware for password hashing, inspect its behavior carefully to avoid double-hashing the new password.

### 7. Frontend and Backend Integration

Connect the Profile page to the new API endpoint.

Verify:

- Correct API base URL configuration.
- Authentication token or session is included in the request.
- CORS configuration supports production and localhost.
- Correct request and response handling.
- Proper success and failure notifications.
- Loading state and form reset behavior.

The feature must work on both:

- Localhost development.
- Production deployment using Vercel and Render.

Do not hardcode environment-specific URLs.

### 8. Testing Requirements

Test the following scenarios:

**Successful password change**
- Enter the correct current password.
- Enter a valid new password.
- Confirm the new password.
- Verify the password updates successfully.

**Invalid password scenarios**
- Incorrect current password.
- New password identical to current password.
- Mismatched confirmation password.
- Empty password fields.
- New password below the required strength.
- Missing authentication.

**Security tests**
- Attempt to change a password without authentication.
- Attempt to change another user's password.
- Verify the old password no longer works.
- Verify the new password works.
- Verify password hashes are never returned.
- Verify existing sessions or tokens follow the intended invalidation policy.

**Regression tests**
- Registration still works.
- Login still works.
- Logout still works.
- Profile information can still be updated.
- Document upload, sharing, viewing, and downloading still work according to existing permissions.

### 9. Documentation and Code Quality

- Update README.md with the Change Password feature.
- Document the API endpoint and its request/response behavior.
- Add or update automated backend and frontend tests.
- Follow the existing folder structure and naming conventions.
- Remove unused code and unnecessary dependencies.
- Ensure no secrets or `.env` files are committed.

### 10. GitHub Commit and Push

After implementation:

1. Review all modified files.
2. Run frontend and backend builds.
3. Run automated tests.
4. Verify there are no TypeScript, lint, or runtime errors.
5. Check `git status`.
6. Ensure no credentials, `.env` files, or generated build artifacts are staged.
7. Commit the changes using:

`feat: add secure change password functionality`

8. Push the changes to:

`https://github.com/shanmukh2396/TrustVault.git`

9. Push to the existing `main` branch without overwriting remote history.
10. Verify that the commit appears on GitHub.

### 11. Final Expected Result

The TrustVault application must have a fully functional Change Password feature in the Profile page.

Users must be able to:
- Enter their current password.
- Set a new password.
- Confirm the new password.
- Change their password securely.
- Receive clear success or error feedback.
- Log in using their new password.

All existing project features, UI design, authentication logic, and security protections must remain intact.

**Final report:** Provide the files modified, API endpoint details, security measures implemented, test results, build results, deployment status, and GitHub commit hash.

Do not claim that the feature is deployed or working in production unless it has actually been verified.
