1. Master Prompt -- Build TrustVault: Secure Document Sharing System
Purpose: Define the original end-to-end TrustVault application,
architecture, functionality, security requirements, testing
expectations, and deliverables.

Prompt:

Act as a senior full-stack software engineer, cybersecurity architect,
UI/UX designer, and application security tester.

Build a complete, production-quality web application named
TrustVault, a secure document-sharing platform that allows users to
upload confidential documents, share them with specific users, assign
permissions, revoke access immediately, and maintain a tamper-evident
audit trail.

This is a security-focused application. Security is more important than
visual appearance. Do not create a frontend-only prototype. Implement a
fully functional application with real backend APIs, database
persistence, authentication, file storage, and server-side
authorization.
1.1 Technology stack
- Frontend: React.js with TypeScript, Vite, Tailwind CSS, shadcn/ui,
  Lucide React, and Axios or Fetch API.
- Backend: Node.js, Express.js, TypeScript, and REST APIs.
- Original database requirement: PostgreSQL and Prisma ORM. This was
  the initial requirement and was subsequently superseded by Prompt 3,
  which migrates the project to MongoDB Atlas and Mongoose.
- Authentication: Argon2id or bcrypt password hashing, secure
  server-side sessions, HTTP-only cookies, appropriate Secure and
  SameSite attributes, and CSRF protection for state-changing
  requests.
- File storage: Private object storage or private server-side storage.
  Never expose storage directories publicly. Use randomized storage
  keys and authenticated backend endpoints.
- Security: Helmet.js, rate limiting, Zod validation, role-based
  access control, server-side permission checks, and SHA-256 audit-log
  integrity.
- Original deployment targets: Vercel for the frontend and Render or
  Railway for the backend. The database and file-storage requirements
  were later updated by subsequent prompts.
Use environment variables for all secrets and credentials.
1.2 Application design and pages
Create a modern, professional, cybersecurity-themed, responsive
interface with a dark navy background, white and light-gray surfaces,
blue and violet accents, clean typography, rounded corners, subtle
shadows, and smooth transitions.

Application name: TrustVault

Tagline: "Your Documents. Your Control. Your Security."

Create these pages:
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
1.3 Authentication
Implement registration and login with full name, email, password, and
password confirmation.

Requirements:
- Validate email addresses and enforce strong password requirements.
- Hash passwords using Argon2id or bcrypt. Never store plaintext
  passwords.
- Prevent duplicate email registration.
- Use secure sessions and regenerate the session identifier after
  login.
- Implement logout and session expiration.
- Protect authenticated routes.
- Add login rate limiting.
- Record successful and failed login attempts in the security audit
  log.
- Unauthenticated users must not access protected resources.
1.4 Document upload and storage
Allow authenticated users to upload PDF, DOC, DOCX, TXT, XLS, XLSX, PNG,
JPG, and JPEG files.

Include drag-and-drop upload, file selection, size and type validation,
upload progress, document title, and optional description.

Store document metadata including document ID, owner ID, original
filename, randomized storage key, MIME type, file size, SHA-256
checksum, and upload timestamp.

Every uploaded document must be private by default. Only the owner can
access it until explicit sharing permissions are granted.

Validate file signatures, not just extensions or browser-supplied MIME
types. Generate storage keys independently of user-supplied filenames.
Never create public file URLs or place confidential files in publicly
accessible folders.
1.5 Document sharing and permissions
Allow document owners to search for registered users by email, select
recipients, choose permission levels, grant access, view existing
permissions, change permissions, and revoke permissions.

Permission levels:
- VIEW: May preview or open a document but cannot download the
  original, modify, or delete it.
- DOWNLOAD: May preview and download the original but cannot
  modify or delete it.
- OWNER: Full control over the document, including viewing,
  downloading, sharing, revoking, and deleting.
- ADMIN: Administrative privileges only according to an explicitly
  defined authorization policy.
Store share ID, document ID, owner ID, recipient ID, permission level,
creation and update timestamps, and revocation timestamp or active
status.

Only the document owner or an explicitly authorized administrator may
create, modify, or revoke sharing permissions. Never trust user ID,
document ID, role, or permission supplied by the frontend.
1.6 Server-side authorization -- critical
Implement centralized authorization middleware and service-layer
permission checks, such as:

authorizeDocumentAccess(userId, documentId, action)

Supported actions: VIEW, DOWNLOAD, SHARE, REVOKE, and DELETE.

Every document request must verify that the user has a valid
authenticated session, the document exists, the user owns it or has an
active share, the requested operation is allowed, and the permission has
not been revoked.
- OWNER: Allow permitted owner operations.
- Active VIEW share: Allow VIEW only.
- Active DOWNLOAD share: Allow VIEW and DOWNLOAD.
- REVOKED share: Deny all shared-user access.
- Unauthorized user: Deny all access.
- ADMIN: Allow only explicitly authorized administrative operations
  and audit every administrative action.
Return HTTP 403 for insufficient permissions and avoid leaking document
information to unauthorized users. Never rely on frontend checks, hidden
buttons, React route guards, or client-side document IDs for security.
Enforce authorization on the backend for every document request.
1.7 Immediate revocation
When an owner revokes access, update the sharing record, mark it
inactive or set its revocation timestamp, record exactly one revocation
audit event, and reject all subsequent requests.

Do not use long-lived public URLs, permanent download links, or reusable
bearer tokens that bypass authorization. Do not rely on cached
permissions. Revalidate current permissions on every document access
request. Prefer authenticated backend streaming over exposed storage
URLs.

Already downloaded copies cannot be remotely recalled. Document this
limitation clearly.
1.8 Secure document viewer
Provide authenticated previews for PDFs, images, and text. Do not expose
raw storage paths, public static file hosting, or unrestricted permanent
file URLs.

For VIEW permission, show the preview, hide download controls, and
reject direct download API calls with HTTP 403. DOWNLOAD and OWNER
permissions may download as allowed. The backend must enforce these
rules independently of the UI.
1.9 Audit logging
Record at least:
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
Each record must contain audit ID, actor user ID, action, document ID
where applicable, target user ID where applicable, UTC timestamp,
relevant request metadata, previous hash, and current hash.

Implement a SHA-256 hash chain:

current_hash = SHA256(previous_hash + canonicalized_audit_event_data)

Define a genesis hash. Audit entries must be append-only; do not expose
update or delete operations. Use transactions for security-sensitive
state changes and audit entries. Ensure concurrent writes cannot break
the chain. Provide a full-chain verification function and clearly report
integrity failures.

Every security-relevant operation must generate exactly one
corresponding primary audit event. Avoid duplicates caused by frontend
requests, middleware duplication, or retries. If an audit write fails,
fail closed for security-sensitive state changes.

A hash chain alone does not prevent a privileged database administrator
from rewriting the entire chain. Consider external signed checkpoints
for stronger protection.
1.10 Audit dashboard and application dashboard
Provide an audit dashboard for owners and authorized administrators with
actor, action, document, target user, timestamp, integrity status,
search, filters, event details, and chain verification. Do not provide
edit or delete controls. Ordinary users must not access another owner's
audit history.

The main dashboard must show real database-derived statistics: total
owned documents, documents shared with others, documents shared with the
user, active permissions, revoked permissions, recent uploads, recent
shares, recent audit events, and quick actions. Do not use hardcoded
production demonstration values.
1.11 My Documents, Shared With Me, and Admin Dashboard
My Documents must show document name, file type, upload date, file size,
active recipient count, sharing status, and owner actions.

Shared With Me must show document name, owner, permission, shared date,
and current access status. Only show actions allowed by the current
permission. Revoked documents must no longer be accessible and old URLs
or IDs must fail authorization.

The Admin Dashboard may show users, document metadata, sharing activity,
audit events, integrity verification, and denied access attempts
according to an explicit administrative policy. Administrators must not
automatically be able to impersonate users. Audit privileged actions.
1.12 Original database design and API
The original prompt specified PostgreSQL tables for USERS, SESSIONS,
DOCUMENTS, SHARES, and AUDIT_LOGS, with appropriate constraints,
indexes, foreign keys, and safe historical retention. This database
requirement was later superseded by Prompt 3.

Required REST API groups:
- Authentication: POST /api/auth/register, POST /api/auth/login,
  POST /api/auth/logout, GET /api/auth/me
- Documents: POST /api/documents/upload, GET /api/documents/owned,
  GET /api/documents/shared-with-me, GET /api/documents/:id,
  GET /api/documents/:id/view, GET /api/documents/:id/download,
  DELETE /api/documents/:id
- Sharing: POST /api/documents/:id/share,
  GET /api/documents/:id/shares,
  PATCH /api/documents/:id/shares/:shareId,
  DELETE /api/documents/:id/shares/:shareId
- Audit: GET /api/audit/my-documents, GET /api/audit/document/:id,
  GET /api/audit/verify
- Admin: GET /api/admin/users, GET /api/admin/documents,
  GET /api/admin/audit
Protect endpoints with authentication and authorization middleware.
Validate inputs with Zod. Never expose storage keys, password hashes,
session tokens, or secrets in API responses.
1.13 Security testing -- hard gate
Use Jest or Vitest and Supertest for automated integration tests.
- G1 -- No unauthorized access: Test private document access and
  download attempts by another user, ID changes, manual API calls, and
  old URLs. All unauthorized requests must fail.
- G2 -- Immediate revocation: Share a document, verify access,
  revoke access, then retry the same view URL, download URL, and
  document ID. All subsequent requests must fail.
- G3 -- Permission enforcement: VIEW must permit preview and deny
  direct download. DOWNLOAD must permit preview and download.
- G4 -- Owner authorization: Non-owners must not share, revoke,
  change permissions, or delete another user's document.
- G5 -- Audit integrity: Verify exactly one corresponding event
  per successful operation, required audit fields, append-only
  behavior, successful chain verification, and detection of tampering.
Also test invalid authentication, expired sessions, CSRF, injection
attacks, upload validation, oversized files, MIME spoofing, rate
limiting, session fixation, and concurrent revocation/download requests.

Do not consider the application complete until the security tests pass.
Fix failures and rerun the tests.
1.14 Documentation and development requirements
Create and maintain:
- README.md
- THREATS.md
- PROMPTS.md
- .env.example
- Automated tests
- Database schema and setup
- Development seed script where appropriate
Keep frontend components, backend controllers and services, middleware,
models, validation, audit services, storage services, and integration
tests separated and maintainable.

Do not use fake authentication, mock production APIs, localStorage-only
permissions, hardcoded production accounts, fake audit events, public
document storage, or unresolved critical TODOs.
1.15 Deployment and final deliverables
Deploy the actual application with HTTPS, environment variables, secure
cookies, database setup, private file storage, production logging, and a
health-check endpoint.

Test with at least two separate user accounts. Verify private-document
isolation, permission enforcement, immediate revocation, audit events,
and audit integrity.

Do not claim deployment until the public URL has been tested.

Final deliverables: working deployed application URL, GitHub repository
URL, source code, THREATS.md, PROMPTS.md, database setup, automated
security tests, test report, deployment instructions, and any required
submission details.

Keep the repository private until authorized to make it public.

Final instruction: Prioritize G1--G5 over visual design. Build, run,
test, debug, and deploy the complete application. Fix security-test
failures and report actual results and limitations. Do not claim
unverified functionality.
2. README.md -- Add Complete Project Execution Steps
Purpose: Document how to install, configure, run, test, and build
the existing TrustVault project.

Prompt:

Inspect the complete existing TrustVault project structure before
editing documentation. Identify the actual frontend and backend
directories, package managers, scripts, ports, dependencies, database
setup, and environment variables from the project files.

Create or update README.md with accurate, copy-and-paste-ready
instructions for:
1. Project overview and architecture.
2. Prerequisites and supported runtime versions.
3. Repository setup and dependency installation.
4. MongoDB Atlas setup and connection configuration.
5. Backend environment variables, using placeholders only.
6. Frontend environment variables, using placeholders only.
7. Local backend startup command.
8. Local frontend startup command.
9. Development workflow and expected local URLs.
10. Production build commands for frontend and backend.
11. Automated test commands.
12. Deployment instructions for the actual deployment platforms.
13. Common errors and troubleshooting.
Discover the real scripts from package.json files. Do not invent
commands, directory names, ports, or environment variable names. Explain
which terminal should run each command. Never include real credentials
or secrets. Preserve existing application logic and UI. Ensure the
README matches the actual project rather than an assumed template.
3. PostgreSQL/Prisma to MongoDB Atlas/Mongoose Migration
Purpose: Migrate the existing TrustVault application from PostgreSQL
and Prisma ORM to MongoDB Atlas and Mongoose without weakening security
or recreating the project.

Prompt:

Inspect the entire existing project before making changes.
1. Replace PostgreSQL-specific database integration with MongoDB.
2. Remove Prisma dependencies and configuration only after confirming
   they are no longer required.
3. Install and configure Mongoose.
4. Create MongoDB schemas and models for Users, Sessions, Documents,
   Shares, and AuditLogs.
5. Update controllers, services, middleware, API endpoints, and
   database queries to use Mongoose.
6. Preserve all existing frontend functionality.
7. Preserve authentication, secure sessions, password hashing, and
   role-based access control.
8. Preserve strict server-side document authorization.
9. Ensure VIEW permission cannot download documents.
10. Ensure revoked permissions immediately block all future document
    access.
11. Preserve append-only, cryptographically hash-chained audit logging.
12. Implement concurrency-safe audit-chain writes using MongoDB
    transactions where supported, with an appropriate replica-set
    deployment.
13. Ensure each security-relevant operation generates exactly one audit
    event.
14. Never expose public document storage URLs.
15. Preserve all G1--G5 security guarantees.
16. Rewrite the existing automated security tests for MongoDB.
17. Add tests for unauthorized document access, immediate revocation,
    permission enforcement, ownership restrictions, and audit integrity.
18. Update .env.example, README.md, deployment configuration, and
    THREATS.md.
19. Update PROMPTS.md with the actual migration process and real
    issues encountered.
Use MongoDB indexes and schema validation where appropriate.

Do not weaken security to simplify the migration. Do not leave
PostgreSQL or Prisma references in active application code or deployment
configuration. Run the complete test suite and fix failures before
declaring the migration complete. Do not claim that the application is
secure or deployed until relevant tests and deployment have actually
been verified.
4. TrustVault -- Environment Configuration and MongoDB Integration
Purpose: Inspect and verify the existing MongoDB Atlas integration,
environment variables, database models, authentication, storage,
authorization, audit logging, startup, and security tests.

Prompt:

Act as an expert full-stack developer, backend architect, and
application security engineer.

Project status supplied for this task:
- PostgreSQL has already been removed.
- MongoDB Atlas has already been integrated.
- MongoDB database setup has already been added.
- The existing frontend and backend must be preserved.
- Continue development using Google Antigravity.
First inspect the complete existing project structure and understand the
current implementation.

Do not recreate the project, delete working code, unnecessarily change
the UI, or introduce PostgreSQL or Prisma again.
4.1 Configure environment variables
Identify the frontend and backend directories, existing .env files,
database configuration, authentication configuration, and file-storage
configuration.

Create or update the backend .env using the actual variables required
by the existing implementation. Candidate settings supplied for this
task include:
NODE_ENV=development
PORT=5000
MONGODB_URI=<YOUR_ROTATED_MONGODB_ATLAS_URI>
SESSION_SECRET=<GENERATE_A_STRONG_RANDOM_SECRET>
JWT_SECRET=<GENERATE_A_DIFFERENT_STRONG_RANDOM_SECRET_IF_JWT_IS_USED>
FRONTEND_URL=http://localhost:5173
MAX_FILE_SIZE=10485760
ALLOWED_ORIGINS=http://localhost:5173
These are examples, not permission to introduce unused variables.
Preserve the existing authentication architecture. Do not enable JWT
unnecessarily if the application uses secure server-side sessions.

Requirements:
- Rotate any database credential that has been exposed.
- Use strong, distinct secrets where required.
- Never expose secrets in frontend variables.
- Never hardcode credentials in source code.
- Do not print complete MongoDB connection strings in logs.
- Add .env to .gitignore.
- Use placeholder values only in .env.example.
- Do not commit real credentials to GitHub.
4.2 Verify MongoDB connection
Inspect the Mongoose connection implementation and verify:
- MongoDB Atlas connects successfully.
- The database name is trustvault.
- Connection failures are handled properly.
- The backend waits for the database connection before accepting
  requests.
- Graceful shutdown is implemented.
- Logs do not reveal credentials.
Create or verify GET /api/health. Its successful response should
communicate that the application is TrustVault and the database is
connected, without exposing credentials or sensitive infrastructure
details.
4.3 Verify database models
Inspect or implement the following models without creating duplicates:
1. User
2. Session
3. Document
4. Share
5. AuditLog
Ensure schema validation, unique indexes, ObjectId references,
timestamps, permission validation, and appropriate indexes.
4.4 Verify authentication
Verify registration, login, secure Argon2id or bcrypt password hashing,
HTTP-only cookies, session expiration, server-side logout invalidation,
CSRF protection for cookie-authenticated state-changing requests, and
login rate limiting.

Do not store authentication secrets in localStorage.
4.5 Verify document storage
Ensure private document storage, actual file-type and signature
validation, file-size restrictions, random storage keys, SHA-256
checksums, MongoDB metadata, and no public storage directories or
permanent public document links.

Documents must remain private until explicitly shared.
4.6 Verify authorization and immediate revocation
Enforce OWNER, VIEW, DOWNLOAD, REVOKED, and UNAUTHORIZED behavior on the
server.
- OWNER: Full permitted control.
- VIEW: May view but cannot download.
- DOWNLOAD: May view and download.
- REVOKED: Cannot view or download.
- UNAUTHORIZED: Cannot access.
Only owners or explicitly authorized administrators may share, revoke,
or delete documents. Check current MongoDB permission state on every
access request. Do not trust frontend permission checks or cache
authorization decisions.

On revocation, update the sharing record, record the revocation
timestamp, write an audit event, and reject subsequent requests. Old
IDs, URLs, and reusable tokens must not bypass revocation.
4.7 Verify audit logging
Record registration, successful and failed login, logout, upload, view,
download, sharing, permission changes, revocation, deletion, and access
denial as applicable.

Each event must include actor ID, action, document ID where applicable,
target user where applicable, UTC timestamp, previous hash, and current
hash.

Use SHA-256 hash chaining. Ensure concurrency-safe writes and atomic
transactions for security-sensitive operations. Do not allow application
APIs to modify or delete audit records. Ensure exactly one primary event
per security-relevant operation.
4.8 Verify startup and security tests
Inspect package.json and identify the actual startup commands. Verify
dependencies, environment loading, MongoDB connection, backend startup,
frontend startup, API connectivity, CORS, and local cookie behavior.

Run integration tests for:
- G1: Unauthorized users cannot access private documents.
- G2: Revoked users cannot access documents through old URLs or IDs.
- G3: VIEW users cannot download through direct API calls.
- G4: Non-owners cannot share, revoke, or delete another user's
  documents.
- G5: Required security events are recorded exactly once and
  audit-chain tampering is detectable.
Fix actual errors before reporting completion.
4.9 Final report
Report files inspected, created, and modified; environment variable
names configured (never values); MongoDB connection status; model
status; authentication status; document storage status; authorization
status; audit logging status; security test results; and actual run
commands.

Do not claim a feature works unless verified. Do not expose passwords or
secrets. Do not deploy until local integration and security tests are
successful.
5. Update MongoDB URI and Markdown Documentation
Purpose: Update the MongoDB Atlas connection configuration and
relevant Markdown documentation to reflect the new connection string
format.

Prompt:

Inspect the existing TrustVault project and locate all MongoDB
connection configuration and documentation references.

Update the backend environment configuration to use the newly supplied
MongoDB Atlas URI. The URI format supplied is:
mongodb+srv://trustvault_user:<PASSWORD>@<CLUSTER>.mongodb.net/?retryWrites=true&w=majority
The <PASSWORD> and <CLUSTER> values are placeholders. Replace them
only in the private deployment environment with the actual rotated
database password and actual Atlas cluster hostname. Do not put real
credentials in source code, Markdown files, .env.example, terminal
output, or Git history.

Requirements:
1. Keep the database name set to trustvault using the correct
   connection configuration.
2. Use the environment variable MONGODB_URI if that is what the
   existing backend expects; inspect before changing names.
3. Update .env.example with a safe placeholder only.
4. Update README.md, THREATS.md, and other relevant Markdown files
   so they describe MongoDB Atlas and Mongoose accurately.
5. Remove outdated active PostgreSQL and Prisma instructions where they
   no longer apply.
6. Do not remove historical context when it is useful; label superseded
   architecture details clearly.
7. Do not change unrelated application logic.
8. Verify that the application reads the URI from the environment and
   does not log it.
9. Report exactly which files were changed and how the connection was
   verified. Do not claim a successful connection unless it was tested.
6. GitHub Setup, Project Build Checks, and Deployment Readiness
Purpose: Prepare the existing project for GitHub and deployment,
identify build errors, and push the complete project to the specified
repository.

Prompt:

Inspect the entire existing TrustVault repository before making changes.
Preserve the existing project and application logic.

Target GitHub repository:

https://github.com/shanmukh2396/TrustVault.git

Prepare the project for deployment:
1. Inspect the frontend and backend directories and their package
   files.
2. Verify .gitignore excludes .env, secrets, private uploads, build
   artifacts where appropriate, node_modules, and other generated or
   sensitive files.
3. Verify .env.example contains placeholders only.
4. Search for hardcoded credentials, tokens, private keys, and database
   URIs. Remove secrets from tracked files. If any secret was committed
   previously, explain that rotating it is required; deleting it from
   the latest commit alone does not erase Git history.
5. Check that the README has accurate installation, environment, build,
   test, and deployment instructions.
6. Install dependencies using the package manager and lockfiles already
   used by the project.
7. Run the frontend production build.
8. Run the backend TypeScript compilation/build.
9. Verify the backend production start command and generated entry
   point. Fix incorrect paths or scripts based on the actual project
   structure.
10. Run the complete available test suite, including G1--G5 security
    tests.
11. Fix genuine errors without changing unrelated functionality or
    weakening security.
12. Search active source code and deployment configuration for obsolete
    PostgreSQL and Prisma references.
13. Inspect Render and Vercel configuration for correct build commands,
    output directories, start commands, and environment-variable names.
14. Report all commands executed and their actual results.
Then initialize or update Git safely. Use the following workflow,
adapting it if a repository or remote already exists:
git status
git init
git add .
git status
git commit -m "Prepare TrustVault for deployment"
git branch -M main
git remote add origin https://github.com/shanmukh2396/TrustVault.git
git push -u origin main
If origin already exists, inspect it and update it with
git remote set-url origin ... rather than adding a duplicate remote.
If the repository already has commits, inspect its history and reconcile
safely; do not overwrite remote history blindly.

Do not use git add README.md as the only staging command because the
goal is to add the complete project. Before committing, inspect
git status and confirm that no .env files or secrets are staged.

GitHub authentication must use the user's authorized Git credential
manager or token mechanism. Never request or write a personal access
token into source code.

Do not claim that the push succeeded unless Git confirms it. Provide the
repository URL, commit hash, build results, test results, and unresolved
deployment blockers.
7. Deployment Fix -- CORS, JWT Authentication Flow, Localhost, and GitHub
Purpose: Fix the deployed TrustVault frontend/backend integration,
CORS errors, and authentication flow while preserving all remaining
application logic.

Deployment URLs supplied:
- Render backend: https://trustvault-i9k1.onrender.com
- Vercel frontend: https://frontend-rho-lake-61.vercel.app/
Prompt:

Act as a senior full-stack engineer and deployment debugging specialist
with strong expertise in Express.js, React, TypeScript, CORS, JWT
authentication, cookies, and Render/Vercel deployments.

I have deployed the TrustVault backend and frontend:
- Backend (Render): https://trustvault-i9k1.onrender.com
- Frontend (Vercel): https://frontend-rho-lake-61.vercel.app/
The application must work correctly in both production deployment and
local development.
7.1 Inspect before changing
Inspect the complete existing project, including:
- Frontend API client and base URL configuration.
- Login, registration, logout, and current-user/authentication-check
  flows.
- Backend authentication routes, controllers, services, and
  middleware.
- JWT generation and verification, if JWT is actually used.
- Session and cookie configuration, if cookie-based sessions are used.
- Express CORS middleware and middleware ordering.
- Render service configuration and environment variables.
- Vercel environment variables and deployment configuration.
- Existing .env and .env.example files.
- Existing tests and current Git status.
Do not recreate the project. Do not change the UI or unrelated
application logic. Do not replace the existing authentication
architecture without proving that a change is necessary.
7.2 Fix CORS correctly
Configure the backend to allow the exact production frontend origin:

https://frontend-rho-lake-61.vercel.app

Also support the actual local development origin discovered from the
Vite configuration, commonly:

http://localhost:5173

Requirements:
1. Use an explicit allowlist of trusted origins from environment
   variables.
2. Do not use Access-Control-Allow-Origin: * when credentials are
   enabled.
3. Set Access-Control-Allow-Credentials: true only if the existing
   authentication flow requires cookies.
4. Correctly handle OPTIONS preflight requests.
5. Allow only required HTTP methods and headers.
6. Ensure CORS middleware is registered before routes.
7. Avoid duplicate or conflicting CORS headers.
8. Reject untrusted origins without breaking non-browser health checks.
9. Support both production and localhost without hardcoding
   environment-specific behavior into application code.
10. Verify the actual response headers for preflight and normal API
    requests.
Use the existing configuration conventions where possible. If using an
ALLOWED_ORIGINS environment variable, parse it safely as a
comma-separated list and document the exact value required in Render.
7.3 Verify and fix the authentication flow
Trace the complete authentication lifecycle from the deployed frontend
to the deployed backend:
1. User registration.
2. User login.
3. Credential validation.
4. JWT creation and signing, if JWT is used.
5. Token delivery and storage according to the existing secure
   architecture.
6. Authenticated API requests.
7. Authentication middleware verification.
8. Current-user/profile request after login or page refresh.
9. Protected route access.
10. Logout and token/session invalidation.
Do not assume JWT is used merely because this prompt mentions it.
Inspect the actual code first. If the application uses server-side
sessions and HTTP-only cookies, preserve that design unless a concrete
defect requires a carefully justified change.

If JWT is used:
- Use a strong secret supplied through Render environment variables.
- Ensure the signing and verification configuration matches.
- Validate token expiry and relevant claims.
- Reject missing, malformed, expired, or invalid tokens.
- Do not expose signing secrets to the frontend.
- Do not store sensitive tokens in localStorage unless the existing
  architecture has been reviewed and a safer compatible design is not
  feasible.
- Ensure the frontend sends authentication credentials in the way the
  backend expects.
If cookies are used:
- Configure HttpOnly, Secure, and appropriate SameSite
  attributes for production.
- Configure credentialed CORS and frontend requests consistently.
- Set cookie domain and path only when actually required.
- Account for cross-site cookie behavior between Vercel and Render.
- Preserve CSRF protection for state-changing requests.
- Ensure local development cookie behavior remains functional.
Do not mix JWT and session authentication unnecessarily. Fix the actual
architecture already present.
7.4 Configure frontend API URLs
Inspect the existing frontend API client. Ensure production API requests
target:

https://trustvault-i9k1.onrender.com

Use the correct environment-variable mechanism for the actual frontend
build system (for example, Vite's VITE_ prefix if the project uses
Vite).

For local development, use the backend's actual local URL and port
discovered from the project configuration.

Requirements:
- Do not hardcode production URLs throughout components.
- Use one centralized API configuration.
- Ensure no production build accidentally points to localhost.
- Ensure local development does not accidentally point to production
  unless explicitly configured.
- Ensure authentication requests use the correct credentials behavior.
- Handle network errors, 401 responses, and expired authentication
  consistently.
Document the required Vercel and local environment variables without
including secrets.
7.5 Verify Render and Vercel configuration
Inspect actual deployment settings and configuration files.

For Render, verify:
- Correct backend root directory.
- Correct install/build command.
- Correct production start command.
- Correct generated entry point.
- Required environment variables.
- MongoDB Atlas connection configuration.
- NODE_ENV=production.
- CORS allowlist includes the deployed Vercel origin.
- Health endpoint is reachable.
For Vercel, verify:
- Correct frontend root directory.
- Correct install/build command.
- Correct output directory.
- Correct production API base URL.
- Required frontend environment variables.
- Environment changes are followed by a new deployment.
Do not expose secrets in deployment logs or reports.
7.6 Test production and localhost authentication
Run the available automated tests and add or update tests for:
- Registration success and duplicate registration.
- Login success and invalid credentials.
- Missing or invalid authentication.
- Expired JWT or session.
- Current-user endpoint after login.
- Protected route access.
- Logout and subsequent access denial.
- CORS preflight from the allowed production origin.
- CORS preflight from localhost.
- Rejection of an untrusted browser origin.
- Credentialed requests if cookies are used.
- Refreshing a protected page while authenticated.
Where possible, perform real HTTP checks against the deployed URLs. Use
at least two separate test accounts for relevant authorization checks.
Do not claim that the complete authentication flow works based only on a
successful health endpoint.

Check browser developer-console errors and backend logs where available.
Do not reveal passwords, tokens, cookies, or secrets in test output.
7.7 Preserve the remaining application
Do not change unrelated UI, document operations, sharing behavior,
permissions, database models, audit logic, or other working features.

Preserve all G1--G5 guarantees:
- G1: Unauthorized users cannot access private documents.
- G2: Revoked users cannot access documents through old URLs or IDs.
- G3: VIEW permission cannot download documents.
- G4: Non-owners cannot share, revoke, or delete another user's
  documents.
- G5: Required audit events are recorded exactly once and audit-chain
  tampering is detectable.
Rerun relevant tests after any authentication or middleware changes.
7.8 GitHub update
After making and testing the necessary changes:
1. Inspect git status.
2. Ensure no secrets or .env files are staged.
3. Review the diff to confirm unrelated logic was not changed.
4. Commit the changes with a descriptive message.
5. Push to the existing main branch of:
https://github.com/shanmukh2396/TrustVault.git

Do not overwrite remote history blindly. Verify that the push succeeds.
7.9 Final report
Provide:
1. Root cause of each CORS error found.
2. Authentication-flow issues found and fixes made.
3. Files modified.
4. Render environment variables required (names and safe descriptions
   only).
5. Vercel environment variables required (names and safe descriptions
   only).
6. Localhost configuration and commands.
7. Production API URL and frontend URL.
8. Build results.
9. Automated test results.
10. Actual production HTTP/authentication checks performed.
11. Git commit hash and push status.
12. Remaining issues or limitations.
Do not claim that deployment or authentication is fixed unless the
relevant production checks have actually passed. If a check requires
access to a dashboard, account, browser, or secret that is unavailable,
state exactly what remains for the owner to verify.

Final instruction: Fix only the issues necessary for CORS,
authentication, and deployment compatibility. Preserve all remaining
application logic and security guarantees. Make the application work in
both deployed production and localhost environments.
## 8. Fix Registration, Login, 401 Unauthorized, and 500 Internal Server Errors – Verify Deployment and Push to GitHub

**Project:** TrustVault – Secure Document Sharing System

**Production URLs:**
- Frontend (Vercel): https://frontend-rho-lake-61.vercel.app/
- Backend (Render): https://trustvault-i9k1.onrender.com
- GitHub repository: https://github.com/shanmukh2396/TrustVault.git
- Branch: `main`

### Problem Description

When attempting to register, sign in, or log in to the deployed application, the browser console displays errors similar to:

```text
Failed to load resource: the server responded with a status of 401 ()
api/auth/register:1 Failed to load resource: the server responded with a status of 500 ()
```

These errors indicate that the authentication flow is not working correctly in the deployed application.

### Main Objective

Thoroughly investigate and fix all registration, login, authentication, and API communication issues. Ensure the complete authentication flow works correctly in both production deployment and localhost.

### 1. Inspect the Existing Project

- Examine the complete frontend and backend code before making changes.
- Inspect authentication routes, controllers, middleware, services, models, and API configuration.
- Check the frontend registration and login components and their API requests.
- Inspect environment variables and deployment configuration.
- Check Render backend logs and identify the actual cause of the 500 errors.
- Identify why the application returns 401 responses.
- Do not assume the cause without examining the code and logs.
- Do not recreate the project or replace the existing authentication implementation unnecessarily.

### 2. Fix Registration (500 Internal Server Error)

Investigate and resolve all possible causes of registration failures, including:

- MongoDB Atlas connection and database configuration.
- Mongoose user model and schema validation.
- Required registration fields and request-body validation.
- Password hashing and password validation.
- Duplicate email or username handling.
- Missing or incorrectly configured environment variables.
- JWT secret and token-generation configuration, if JWT is used.
- Backend route and controller errors.
- Incorrect frontend API request payloads.
- CORS and request-header configuration.
- Production-only errors that do not occur locally.

Ensure that registration:
1. Accepts valid user details.
2. Validates all required fields.
3. Securely hashes the password before saving.
4. Saves the user successfully in MongoDB Atlas.
5. Handles duplicate accounts with an appropriate response.
6. Returns the correct response and authentication information according to the existing authentication design.
7. Displays meaningful errors in the frontend instead of generic failures.

Never store plain-text passwords or expose sensitive server errors to the frontend.

### 3. Fix Login and 401 Unauthorized Errors

Investigate why login or protected API requests return 401 errors.

Verify:

- Email and password comparison.
- Password hashing compatibility.
- JWT generation and verification, if JWT authentication is implemented.
- Token expiration and refresh handling, if applicable.
- Authorization header format.
- Frontend token storage and retrieval.
- Authentication middleware.
- User lookup and account validation.
- Protected route configuration.
- Cookie settings, including `SameSite`, `Secure`, credentials, and domain settings, if cookie-based authentication is used.

Make sure the frontend and backend follow the same authentication strategy. Do not introduce JWT authentication if the existing project intentionally uses a different session strategy.

Ensure that:
1. A registered user can log in with valid credentials.
2. Invalid credentials return an appropriate 401 response.
3. Valid authentication information is stored or transmitted securely.
4. Protected routes work after successful login.
5. Refreshing the page does not unexpectedly log out the user.
6. Logging out invalidates or clears the authentication state correctly.
7. Expired or invalid tokens are handled safely.
8. Unauthorized users cannot access protected resources.

Do not disable authentication middleware or remove authorization checks just to eliminate 401 errors.

### 4. Fix Frontend and Backend API Communication

Verify the frontend API configuration and ensure that all authentication requests reach the correct backend.

Production backend:
`https://trustvault-i9k1.onrender.com`

Production frontend:
`https://frontend-rho-lake-61.vercel.app`

Local development should also work without manually changing source code.

Check and correct:
- API base URL configuration.
- Vite environment variables.
- Render environment variables.
- Axios or Fetch configuration.
- Request headers.
- Credentials configuration.
- CORS origin configuration.
- HTTP methods and endpoint paths.
- JSON request and response handling.

Use environment-based configuration for production and development.

Do not hardcode production URLs throughout the application.

Ensure that CORS allows the actual frontend origin and the required localhost development origin. Do not use unrestricted wildcard CORS when credentials are enabled.

### 5. Verify the Complete Authentication Flow

Test the following scenarios in the actual application:

**Registration**
- Register a new user with valid details.
- Register using an existing email.
- Submit missing or invalid fields.
- Verify the user is stored correctly in MongoDB.
- Verify that passwords are hashed.

**Login**
- Log in with valid credentials.
- Log in with an incorrect password.
- Log in with an unregistered email.
- Verify that successful login establishes the expected authentication state.

**Protected Routes**
- Access protected routes after successful login.
- Access protected routes without authentication.
- Access protected routes with an invalid or expired token, if JWT is used.
- Refresh the browser after login.
- Log out and verify protected access is denied.

**Deployment**
- Test registration and login on the deployed Vercel frontend.
- Verify requests reach the deployed Render backend.
- Inspect browser Network and Console errors.
- Inspect Render logs for server-side errors.
- Confirm that localhost frontend and backend authentication also work.

### 6. Preserve Existing Functionality and Security

IMPORTANT:

- Do not modify unrelated application features.
- Do not change the existing UI design unnecessarily.
- Do not remove existing routes or business logic.
- Do not weaken authentication or authorization.
- Do not expose MongoDB credentials, JWT secrets, passwords, or private environment variables.
- Do not commit `.env` files or secrets.
- Keep MongoDB Atlas and Mongoose as the database implementation.
- Preserve the existing document-sharing and permission-management functionality.
- Ensure that all previous security requirements remain intact.

### 7. Run Tests and Verify the Fix

- Run the backend build.
- Run the frontend build.
- Run existing automated tests.
- Add or update authentication tests where necessary.
- Test registration and login endpoints.
- Verify the response status codes and response payloads.
- Check that no PostgreSQL or Prisma configuration is accidentally reintroduced.
- Fix any errors introduced by the changes.

Do not claim that deployment or authentication is fixed unless it has actually been tested.

If access to Render logs, deployment settings, environment variables, or production services is unavailable, clearly identify what could not be verified and provide the exact remaining action.

### 8. Push Changes to GitHub

After completing the fixes:

1. Inspect `git status`.
2. Review all modified files.
3. Ensure `.env`, credentials, secrets, build artifacts, and unnecessary files are not committed.
4. Run the required builds and tests.
5. Commit the complete relevant changes with a meaningful message, such as:

`fix: resolve registration, login, and authentication errors`

6. Push the changes to the existing GitHub repository:

`https://github.com/shanmukh2396/TrustVault.git`

7. Push to the existing `main` branch without overwriting remote history.
8. Verify that the commit is present on GitHub.

### Final Expected Result

The TrustVault application must:

- Register new users successfully.
- Log in existing users successfully.
- Handle invalid credentials correctly.
- Eliminate unintended 401 authentication errors.
- Eliminate the 500 registration error.
- Maintain secure authentication and protected routes.
- Work on both localhost and production deployment.
- Connect correctly between Vercel, Render, and MongoDB Atlas.
- Preserve all existing project features and security logic.
- Have all relevant verified changes pushed to GitHub.

**Final report:** Provide the root causes identified, files modified, fixes implemented, build and test results, production verification results, any remaining deployment actions, and the GitHub commit hash.
