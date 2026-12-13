# ConfigVault

ConfigVault is a MERN environment-configuration manager for teams that need to organize, compare, validate, and audit application settings across Development, Testing, Staging, and Production.

## What it does

- Email/password registration and login with bcrypt-hashed passwords and signed JWTs.
- Owner-scoped project and environment management.
- Configuration CRUD, search, categories, required-key checks, and duplicate protection.
- AES-256-GCM encryption at rest for values marked sensitive; API responses mask those values.
- Backend environment comparisons that never return sensitive values.
- Deterministic validation for empty values, missing required keys, URLs, email addresses, ports, booleans, and JSON.
- Version history with authorized restore operations and corresponding audit events.
- MongoDB-backed dashboard metrics, environment distribution, recent activity, and configuration-health summary.
- Responsive React workspace with search, forms, feedback, confirmation prompts, and compact-layout preference.

## Technology

- **Client:** React, Vite, React Router, Axios, Tailwind CSS, Recharts, Lucide React
- **API:** Node.js, Express, Mongoose, express-validator, bcryptjs, jsonwebtoken
- **Database:** MongoDB (local or Atlas)
- **Tests:** Node.js built-in test runner

## Architecture

The browser uses the REST API under `/api`. JWT bearer authentication protects user data. Each project, environment, configuration, version record, and audit query is scoped to the authenticated owner. Configurations marked sensitive are encrypted using AES-256-GCM before MongoDB writes; the encryption key is supplied outside the source tree.

```text
ConfigVault/
├── client/
│   ├── src/
│   │   ├── components/       # Shared controls and authentication
│   │   ├── pages/            # Workspace modules
│   │   └── services/         # Axios API client
│   ├── vercel.json
│   └── vite.config.js
├── server/
│   ├── config/               # Reserved for runtime configuration
│   ├── controllers/          # API/business logic
│   ├── middleware/           # Auth, request errors, rate limits
│   ├── models/               # Mongoose schemas and indexes
│   ├── routes/               # REST endpoints and request validation
│   ├── tests/
│   ├── utils/                # Encryption, audit, validation, HTTP helpers
│   ├── app.js
│   └── server.js
├── render.yaml
└── README.md
```

### Data model

| Model | Main relationships and controls |
|---|---|
| `User` | Unique normalized email, password hash excluded from normal queries, profile preferences |
| `Project` | Owned by a user; unique owner/identifier pair |
| `Environment` | Owned and scoped to a project; case-insensitive unique name per project; supported environment type |
| `Configuration` | References owner, project, and environment; unique key per environment; sensitive value excluded from normal queries |
| `VersionHistory` | Actor, project/environment references, action, encrypted sensitive snapshots, restore source |
| `AuditLog` | Actor/action/entity references and safe metadata; never records configuration values |

## REST API

All successful responses use `{ "success": true, "data": ... }`; errors use `{ "success": false, "message": ... }`. Protected endpoints require `Authorization: Bearer <token>`. List endpoints accept `page` and `limit` (maximum 100).

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | API and MongoDB readiness |
| `POST` | `/api/auth/register` | Register and receive a JWT |
| `POST` | `/api/auth/login` | Authenticate and receive a JWT |
| `GET` | `/api/auth/me` | Current profile |
| `PATCH` | `/api/auth/profile` | Update profile, password, and compact preference |
| `GET` / `POST` | `/api/projects` | List/search or create projects |
| `GET` / `PATCH` / `DELETE` | `/api/projects/:projectId` | Read, update, or remove a project |
| `GET` / `POST` | `/api/projects/:projectId/environments` | List or create project environments |
| `PATCH` / `DELETE` | `/api/environments/:environmentId` | Update or remove an environment |
| `GET` / `POST` | `/api/configurations` | Search/list or create configurations |
| `PATCH` / `DELETE` | `/api/configurations/:configurationId` | Update or remove a configuration |
| `GET` | `/api/projects/:projectId/compare?firstEnvironmentId=…&secondEnvironmentId=…` | Compare two same-project environments |
| `GET` | `/api/projects/:projectId/validate?environmentId=…` | Validate required and formatted values |
| `GET` | `/api/configurations/versions?projectId=…` | List project version history |
| `POST` | `/api/configurations/versions/:versionId/restore` | Restore a recorded version |
| `GET` | `/api/dashboard` | Owner-scoped dashboard data |
| `GET` | `/api/audit-logs?projectId=…` | Project audit trail |

Configuration requests use `projectId`, `environmentId`, `key`, `value`, and optional `description`, `category`, `sensitive`, and `required`. For a required-key rule, mark the key as `required` in any environment; validation reports it missing from other environments in the same project.

## Local setup

Requirements: Node.js 20.19+ and a reachable MongoDB instance. Atlas credentials and a production deployment are not included in this repository.

1. Copy `server/.env.example` to `server/.env` (PowerShell: `Copy-Item server/.env.example server/.env`), then set `MONGODB_URI`, a random `JWT_SECRET` (at least 32 characters), and a separate `CONFIG_ENCRYPTION_KEY`.
2. Generate secret material locally, for example:

   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Use separate generated values for JWT signing and configuration encryption. Back up `CONFIG_ENCRYPTION_KEY` securely; changing or losing it makes existing sensitive values and snapshots unreadable.
3. Install dependencies if needed:

   ```powershell
   Set-Location server
   npm install
   Set-Location ..\client
   npm install
   ```

4. Start the API and frontend in separate terminals:

   ```powershell
   Set-Location server
   npm run dev
   ```
   ```powershell
   Set-Location client
   npm run dev
   ```

Vite proxies `/api` requests to `http://localhost:5000`. Override the proxy target with `VITE_API_PROXY_TARGET`, or set `VITE_API_URL` in the client environment for a hosted API. `CLIENT_URL` accepts a comma-separated allowlist of browser origins.

## Tests and builds

```sh
cd server && npm test
cd client && npm run lint
cd client && npm run build
```

The backend tests use Node's built-in runner and do not require a live MongoDB instance. They cover crypto integrity, deterministic validation, regex escaping, health/readiness response, unauthenticated access, malformed JSON handling, and safe validation errors. Full registration/project/configuration workflows require a configured MongoDB instance and are not represented as verified without one.

## Deployment

- **Frontend:** `client/vercel.json` enables client-side route fallback. Deploy `client/` to Vercel and set `VITE_API_URL` to the hosted API's `/api` base URL.
- **Backend:** `render.yaml` describes a Render Node web service rooted at `server/`. Set `MONGODB_URI`, `JWT_SECRET`, `CONFIG_ENCRYPTION_KEY`, and `CLIENT_URL` in the Render dashboard; keep credentials in the host's secret environment settings.
- **Database:** Create an Atlas database user with least privilege, restrict network access to the hosting provider where feasible, and keep the URI private.

No production deployment was performed or verified.

## Screenshots

No product screenshots are currently checked into this repository.

## Known limitations

- No shared team roles, invitations, or organization membership; access is scoped to the account that owns a project.
- Authentication rate limiting is process-local. Use a shared rate-limit store before running multiple API instances.
- A live MongoDB connection was not available during this implementation, so database-backed end-to-end workflows still require local/Atlas verification.
- Sensitive values are intentionally never returned in plaintext, including to project owners. Updating a secret requires entering a replacement value.

## Development activity log

See [CODE0_DEVELOPMENT_LOG.md](./CODE0_DEVELOPMENT_LOG.md) for a factual record of the implementation tasks, assistant involvement, files affected, and checks performed. This session was conducted with the Copilot SDK coding assistant; Code0-specific attribution is not independently verifiable.

# Code Quality & Agile Engineering Practices

### 1. Code Smells Identified and Resolved

| Code Smell | Problem Identified | Refactoring Applied | Status |
|---|---|---|---|
| Large component | `client/src/pages/Workspace.jsx` contains 481 lines and multiple independently routed workspace screens, increasing change risk. | Reviewed the component; retained the existing architecture and did not make unrelated feature changes. | Partially resolved - responsibility separation remains incremental work |
| Large controller | `server/controllers/configurationController.js` combines listing, CRUD, comparison, validation, versions, and restore behavior. | Centralized the validation helper import at module scope and preserved the existing API surface. | Resolved for the identified import inconsistency |
| Memory leak risk | `server/middleware/rateLimit.js` kept expired IP buckets in a module-level `Map` indefinitely. | Added lazy eviction of expired buckets once the bucket map reaches 1000 entries. | Resolved |
| Inconsistent session handling | Logout removed application state but did not remove the persisted JWT, and 401 responses did not consistently reset the React session. | Logout now clears the token; the Axios response interceptor clears it and dispatches a session reset event; the application listens and resets React state. | Resolved |
| Stale audit data | Project and environment deletion did not remove associated audit records, leaving references to deleted resources. | Added cleanup of project-scoped and environment-scoped audit records in the deletion paths. | Resolved |
| Unhandled null/number validation | `server/utils/validation.js` called `.trim()` directly on a decrypted value, which could fail for null or non-string runtime data. | Normalized null and non-string values before validation and added a regression test. | Resolved |
| Incorrect validation summary | The passed summary could become misleading when duplicate, missing-required, and malformed entries increased the error count. | Counted passed configurations against keys actually identified as failed and added normalization regression coverage. | Resolved |
| Resource shutdown handling | `server/server.js` used direct process exit after HTTP shutdown and did not explicitly handle database disconnect errors. | Added `.then`/`.catch` handling for Mongoose disconnection before process exit. | Resolved |

### 2. Agile Engineering Methodologies

| Methodology | Purpose | Application in this project | Improvement achieved |
|---|---|---|---|
| Refactoring | Improve readability and maintainability while preserving behavior. | Moved the validation dependency to a stable module import, improved session cleanup, and corrected data cleanup paths. | Reduced inconsistent imports and state/resource leaks. |
| DRY Principle | Eliminate duplicated or scattered logic. | Reused centralized validation and existing HTTP utilities; no new duplicate logic was introduced. | Preserved one validation implementation and response pattern. |
| SOLID Principles | Improve responsibility and dependency boundaries. | Reviewed controller, middleware, route, and utility responsibilities. Introduced no speculative abstractions; kept existing architecture. | Dependency and cleanup concerns are clearer, especially in configuration validation and shutdown. |
| Separation of Concerns | Keep presentation, API, validation, and persistence responsibilities distinct. | Preserved route/controller/model boundaries and kept React session handling in the application/API client layers. | No architectural rewrite; existing boundaries remain consistent. |
| Test-Driven Development | Verify expected behavior before or alongside fixes. | Tests were not written before the fixes in this session; regression tests were added after implementation for null validation and pagination normalization. | Two focused backend regression cases were added. Strict Red-Green-Refactor was not claimed. |
| Pair Programming Review | Check implementation and maintainability from two perspectives. | Simulated developer and reviewer passes reviewed authentication state, resource cleanup, validation, API ownership, and error handling. | Identified and fixed session, rate-limit, validation, and deletion consistency issues. |
| Continuous Integration | Automatically install dependencies and run quality gates. | Added `.github/workflows/ci.yml` for backend lint/tests/audit and frontend lint/build/audit. | Pull requests and pushes have a repeatable CI entry point. |
| Regression Testing | Prevent existing behavior from breaking. | Ran the existing 10-test backend baseline, then added 2 tests and ran the 12-test suite after changes. | 12/12 backend tests passed. |
| Iterative Development | Deliver small, verifiable changes. | Changes were grouped into session, cleanup, validation, CI, documentation, and verification steps. | Each change was checked with targeted tests or builds. |
| Code Review | Inspect readability, security, maintainability, and performance. | Reviewed routes, controllers, middleware, models, React components, API handling, secrets, and dependencies. | Verified existing owner scoping and sensitive-value masking; found no dependency vulnerabilities. |

The following are reviewed but not implemented:

- Full splitting of the 481-line workspace module would be a larger feature refactor and was deferred to avoid unnecessary behavior risk.
- A shared/distributed rate-limit store was not implemented because the deployment currently documents the limiter as process-local and no Redis-compatible dependency is configured.
- Live MongoDB, authentication workflows, and production deployment could not be verified without environment credentials and an available database.

### 3. Testing and Quality Assurance

| Testing Method | Tool Used | Purpose | Result |
|---|---|---|---|
| Static Analysis | `oxlint` for the client; `node --check` for 30 server JavaScript files | Detect syntax and React code issues | Passed: backend syntax 30/30; frontend lint completed with 5 existing set-state-in-effect warnings and no errors |
| Unit Testing | Node.js built-in test runner | Test individual utilities and HTTP behavior | Passed: 12/12 tests |
| Integration Testing | Not configured beyond in-process Express HTTP tests | Verify component interactions | Not configured as a separate suite; 3 existing HTTP-level tests passed within the backend test runner |
| Regression Testing | `node --test` | Prevent existing defects and verify the 2 added regression cases | Passed: 12/12 |
| Build Testing | Vite `npm run build` | Verify production frontend build | Passed |
| Security Audit | `npm audit --omit=dev` for server and client | Identify production dependency vulnerabilities | Passed: 0 vulnerabilities in each package |

Additional actual checks:

- `npm run lint` for the backend added and passed.
- `npm run build` produced the production client bundle successfully.
- No TODO or FIXME markers were found in server/client source.
- API/database live integration was not executed because this environment has no configured MongoDB credentials or running database.

### 4. Code Quality Improvements

- **Reduced inconsistency:** Moved configuration validation to a top-level utility import.
- **Reduced resource risk:** Expired authentication limiter buckets are now evicted instead of accumulating indefinitely.
- **Improved session safety:** Logout and 401 responses now clear persisted authentication consistently.
- **Improved data consistency:** Deleting projects and environments now removes associated audit records.
- **Improved validation robustness:** Null and non-string values no longer reach `.trim()` unsafely.
- **Improved test coverage:** Backend test count increased from 10 to 12.
- **Improved CI coverage:** Added automated backend lint/test/audit and frontend lint/build/audit workflow configuration.
- **Improved observability:** Existing server startup now handles HTTP/database shutdown explicitly.

No code-coverage percentage was available; no coverage tool is configured.

### 5. Final Quality Audit Summary

- **Total files inspected:** 61 project files outside `node_modules`, generated client `dist`, and `.git`
- **Total code smells identified:** 8
- **Total code smells resolved:** 7 fully resolved; 1 large-component smell partially resolved and deferred
- **Total tests executed:** 12
- **Tests passed:** 12
- **Tests failed:** 0
- **Build status:** Passed
- **Remaining technical debt:** Existing 481-line workspace component remains a maintainability hotspot; frontend set-state-in-effect lint warnings remain; process-local rate limiting should become shared in multi-instance deployments; live database/E2E verification remains unexecuted.
- **Known limitations:** No live MongoDB instance or deployment credentials were available; no browser automation, API E2E suite, or production deployment was performed.
